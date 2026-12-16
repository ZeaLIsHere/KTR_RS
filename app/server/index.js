const fs = require("node:fs");
const path = require("node:path");
const express = require("express");
const { createAuthService } = require("./auth");
const { createDatabase } = require("./db");
const { createPrivacyGate } = require("./privacyGate");
const { createSlaEngine, SLA_TARGET_SECONDS } = require("./slaEngine");

function createApp(options = {}) {
  const db = createDatabase(options.dbPath);
  const auth = createAuthService(db, options.authOptions);
  const privacyGate = createPrivacyGate(db, options.privacyOptions);
  const slaEngine = createSlaEngine(db);

  const app = express();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    const allowedOrigin = process.env.CORS_ORIGIN || "*";
    res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, x-ktr-token, x-staff-unit");
    if (req.method === "OPTIONS") {
      return res.sendStatus(204);
    }
    return next();
  });
  app.use(express.json({ limit: "32kb" }));

  // Staff authentication endpoints
  app.post("/api/auth/login", (req, res) => {
    const result = auth.login(req.body?.username, req.body?.password);
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    return res.json({ token: result.token, user: result.user });
  });

  app.get("/api/auth/me", auth.requireAuth(), (req, res) => {
    return res.json({ user: req.user });
  });

  app.post("/api/auth/logout", (_req, res) => {
    return res.json({ ok: true });
  });

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, service: "ktr-rs-api", slaTargetSeconds: SLA_TARGET_SECONDS });
  });

  app.get("/api/session-token", (_req, res) => {
    res.json({ token: privacyGate.issueSessionToken() });
  });

  app.get("/api/zones", (_req, res) => {
    const zones = db.prepare("SELECT * FROM zones ORDER BY prioritas DESC, nama ASC").all();
    res.json({ zones });
  });

  app.get("/api/stream", auth.requireAuth({ allowQueryToken: true }), (req, res) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

    const remove = slaEngine.addSseClient(res, req.user.role);
    const keepAlive = setInterval(() => {
      try {
        res.write(": ping\n\n");
      } catch {
        clearInterval(keepAlive);
      }
    }, 25000);

    req.on("close", () => {
      clearInterval(keepAlive);
      remove();
    });
  });

  app.get("/api/incidents", auth.requireAuth(), (req, res) => {
    const whereClause =
      req.user.role === "KEAMANAN"
        ? "WHERE (i.status = 'ESCALATED' OR (i.status = 'CLOSED' AND i.escalated_at IS NOT NULL))"
        : "";
    const rows = db
      .prepare(
        `SELECT i.*, z.nama AS nama_zona, z.lantai, z.lantai_num, z.kategori, z.zone_id
         FROM incidents i
         JOIN zones z ON z.kode = i.kode_zona
         ${whereClause}
         ORDER BY i.created_at DESC
         LIMIT 100`
      )
      .all();
    res.json({ incidents: rows.map(slaEngine.enrichIncident) });
  });

  app.get("/api/incidents/active", auth.requireAuth(), (req, res) => {
    const whereClause =
      req.user.role === "KEAMANAN" ? "WHERE i.status = 'ESCALATED'" : "WHERE i.status != 'CLOSED'";
    const rows = db
      .prepare(
        `SELECT i.*, z.nama AS nama_zona, z.lantai, z.lantai_num, z.kategori, z.zone_id
         FROM incidents i
         JOIN zones z ON z.kode = i.kode_zona
         ${whereClause}
         ORDER BY i.created_at DESC`
      )
      .all();
    res.json({ incidents: rows.map(slaEngine.enrichIncident) });
  });

  app.post("/api/incidents", (req, res) => {
    const source = req.body?.sumber === "STAF_POLI" ? "STAF_POLI" : "QR_ANONIM";
    if (source === "QR_ANONIM") {
      const token = req.get("x-ktr-token") || "";
      const check = privacyGate.validateAnonymousReport(req.body, token);
      if (!check.ok) {
        return res.status(check.status).json({ error: check.error });
      }
      const created = slaEngine.createIncident({
        kode_zona: check.payload.kode_zona,
        sumber: "QR_ANONIM",
        jenis: check.payload.jenis,
        catatan: check.payload.catatan,
      });
      return res.status(201).json({ incident: created });
    }

    // Internal staff report requires valid staff session token
    const staffUser = auth.authenticateRequest(req);
    if (!staffUser) {
      return res.status(401).json({ error: "Autentikasi petugas diperlukan untuk mencatat laporan internal." });
    }

    const kodeZona = typeof req.body?.kode_zona === "string" ? req.body.kode_zona.trim().toUpperCase() : "";
    const jenis = typeof req.body?.jenis === "string" ? req.body.jenis.trim().toUpperCase() : "";
    const zone = db.prepare("SELECT kode FROM zones WHERE kode = ?").get(kodeZona);
    if (!zone) {
      return res.status(404).json({ error: "Kode zona tidak terdaftar." });
    }
    if (jenis !== "ROKOK" && jenis !== "VAPE") {
      return res.status(400).json({ error: "Jenis pelanggaran harus ROKOK atau VAPE." });
    }
    const catatan = typeof req.body?.catatan === "string" ? req.body.catatan.trim().slice(0, 160) : "";
    const created = slaEngine.createIncident({
      kode_zona: kodeZona,
      sumber: "STAF_POLI",
      jenis,
      catatan,
    });
    return res.status(201).json({ incident: created });
  });

  const handleStatusUpdate = (req, res) => {
    if (req.user.role === "KEAMANAN") {
      const existing = slaEngine.getIncidentById(req.params.id);
      if (!existing) {
        return res.status(404).json({ error: "Insiden tidak ditemukan." });
      }
      const rawTarget = String(req.body?.status || "").trim().toLowerCase();
      const isClosing = rawTarget === "closed" || rawTarget === "selesai";
      if (existing.status !== "ESCALATED" || !isClosing) {
        return res.status(403).json({
          error:
            "Satpam hanya dapat menyelesaikan laporan yang telah dieskalasi oleh Tim KTR atau Admin.",
        });
      }
    }

    const handledBy =
      (typeof req.body?.ditangani_oleh === "string" && req.body.ditangani_oleh.trim()) ||
      `${req.user.display_name} (${req.user.username})`;
    const result = slaEngine.transitionStatus(
      req.params.id,
      req.body?.status,
      req.body?.tindak_lanjut,
      handledBy
    );
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    return res.json({ incident: result.incident });
  };

  app.patch(
    "/api/incidents/:id/status",
    auth.requireAuth(),
    auth.requireRole(["ADMIN", "TIM_KTR", "KEAMANAN"]),
    handleStatusUpdate
  );
  app.patch(
    "/api/laporan/:id/status",
    auth.requireAuth(),
    auth.requireRole(["ADMIN", "TIM_KTR", "KEAMANAN"]),
    handleStatusUpdate
  );

  // Analytics & Zero-PII Audit Dashboard (Admin only)
  app.get("/api/analytics", auth.requireAuth(), auth.requireRole(["ADMIN"]), (_req, res) => {
    const incidents = db
      .prepare(
        `SELECT i.*, z.nama AS nama_zona, z.prioritas
         FROM incidents i
         JOIN zones z ON z.kode = i.kode_zona
         ORDER BY i.created_at DESC`
      )
      .all();

    const measured = incidents.filter((i) => typeof i.durasi_sla_detik === "number");
    const compliant = measured.filter((i) => i.durasi_sla_detik <= SLA_TARGET_SECONDS);
    const slaCompliancePct = measured.length > 0 ? Math.round((compliant.length / measured.length) * 100) : 100;
    const avgSlaSeconds =
      measured.length > 0
        ? Math.round(measured.reduce((acc, i) => acc + i.durasi_sla_detik, 0) / measured.length)
        : 0;

    const byZone = db
      .prepare(
        `SELECT z.kode, z.nama, z.prioritas,
                COUNT(i.id) AS total_insiden,
                SUM(CASE WHEN i.jenis = 'VAPE' THEN 1 ELSE 0 END) AS total_vape,
                SUM(CASE WHEN i.jenis = 'ROKOK' THEN 1 ELSE 0 END) AS total_rokok,
                SUM(CASE WHEN i.status != 'CLOSED' THEN 1 ELSE 0 END) AS aktif
         FROM zones z
         LEFT JOIN incidents i ON i.kode_zona = z.kode
         GROUP BY z.kode, z.nama, z.prioritas
         ORDER BY total_insiden DESC, z.prioritas DESC`
      )
      .all();

    const hourlyCounts = Array.from({ length: 24 }, (_, hour) => ({ hour, count: 0 }));
    for (const inc of incidents) {
      const h = new Date(inc.created_at).getHours();
      if (hourlyCounts[h]) hourlyCounts[h].count += 1;
    }

    const auditLogs = db
      .prepare("SELECT * FROM privacy_audit_logs ORDER BY created_at DESC LIMIT 20")
      .all();

    res.json({
      summary: {
        totalInsiden: incidents.length,
        insidenAktif: incidents.filter((i) => i.status !== "CLOSED").length,
        slaCompliancePct,
        avgSlaSeconds,
        slaTargetSeconds: SLA_TARGET_SECONDS,
      },
      byZone,
      hourlyCounts,
      recentIncidents: incidents.slice(0, 12),
      auditLogs,
    });
  });

  // Serve built frontend in production if present
  const distDir = path.join(__dirname, "..", "client", "dist");
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  return { app, db };
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3001);
  const { app } = createApp({ dbPath: process.env.DB_PATH || undefined });
  app.listen(port, "0.0.0.0", () => {
    console.log(`KTR Rumah Sakit API berjalan di http://localhost:${port}`);
  });
}

module.exports = { createApp };
