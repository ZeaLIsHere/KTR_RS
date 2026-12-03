const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const express = require("express");
const { createDatabase } = require("./db");
const { createPrivacyGate } = require("./privacyGate");
const { createSlaEngine, SLA_TARGET_SECONDS } = require("./slaEngine");

function createApp(options = {}) {
  const db = createDatabase(options.dbPath);
  const privacyGate = createPrivacyGate(db, options.privacyOptions);
  const slaEngine = createSlaEngine(db);

  const app = express();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    const allowedOrigin = process.env.CORS_ORIGIN || "*";
    res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-ktr-token, x-staff-unit");
    if (req.method === "OPTIONS") {
      return res.sendStatus(204);
    }
    return next();
  });
  app.use(express.json({ limit: "32kb" }));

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

  app.get("/api/stream", (req, res) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

    const remove = slaEngine.addSseClient(res);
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

  app.get("/api/incidents", (_req, res) => {
    const rows = db
      .prepare(
        `SELECT i.*, z.nama AS nama_zona, z.lantai, z.lantai_num, z.kategori, z.zone_id
         FROM incidents i
         JOIN zones z ON z.kode = i.kode_zona
         ORDER BY i.created_at DESC
         LIMIT 100`
      )
      .all();
    res.json({ incidents: rows.map(slaEngine.enrichIncident) });
  });

  app.get("/api/incidents/active", (_req, res) => {
    const rows = db
      .prepare(
        `SELECT i.*, z.nama AS nama_zona, z.lantai, z.lantai_num, z.kategori, z.zone_id
         FROM incidents i
         JOIN zones z ON z.kode = i.kode_zona
         WHERE i.status != 'CLOSED'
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

    // Internal staff report (requires valid zone & jenis, never stores personal identity)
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

  app.post("/api/incidents/sensor", (req, res) => {
    const kodeZona = typeof req.body?.kode_zona === "string" ? req.body.kode_zona.trim().toUpperCase() : "TOILET_TANGGA_L1";
    const zone = db.prepare("SELECT * FROM zones WHERE kode = ?").get(kodeZona);
    if (!zone || !zone.sensor_aktif) {
      return res.status(400).json({ error: "Zona tidak memiliki sensor kualitas udara non-kamera aktif." });
    }

    const pm25 = Number(req.body?.pm25 ?? 82);
    const voc = Number(req.body?.voc ?? 640);
    if (!Number.isFinite(pm25) || !Number.isFinite(voc) || pm25 < 35) {
      return res.status(400).json({ error: "Nilai ambang sensor PM2.5 belum melewati batas pemicu (>= 35 ug/m3)." });
    }

    privacyGate.recordAudit(
      "SENSOR_NON_CAM",
      kodeZona,
      `Trigger PM2.5=${Math.round(pm25)} ug/m3, VOC=${Math.round(voc)} ppb tanpa kamera atau identitas.`
    );

    const created = slaEngine.createIncident({
      kode_zona: kodeZona,
      sumber: "SENSOR_UDARA",
      jenis: pm25 > 95 ? "ROKOK" : "VAPE",
      catatan: `Deteksi ambang partikel PM2.5 (${Math.round(pm25)} ug/m3) & VOC (${Math.round(voc)} ppb) oleh sensor non-kamera.`,
    });
    return res.status(201).json({ incident: created });
  });

  const handleStatusUpdate = (req, res) => {
    const handledBy =
      (typeof req.body?.ditangani_oleh === "string" && req.body.ditangani_oleh.trim()) ||
      req.get("x-staff-unit") ||
      "Regu Piket Keamanan";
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

  app.patch("/api/incidents/:id/status", handleStatusUpdate);
  app.patch("/api/laporan/:id/status", handleStatusUpdate);

  // Modul 1: SIMRS Pre-Visit Reminder & Queue Registration
  app.get("/api/simrs/reminders", (_req, res) => {
    const reminders = db
      .prepare("SELECT * FROM simrs_reminders ORDER BY created_at DESC LIMIT 30")
      .all();
    res.json({ reminders });
  });

  app.post("/api/simrs/register", (req, res) => {
    const poli = typeof req.body?.poli === "string" ? req.body.poli.trim() : "";
    const kanal = typeof req.body?.kanal === "string" ? req.body.kanal.trim() : "WhatsApp & Tiket Antrean";
    if (!poli) {
      return res.status(400).json({ error: "Poli tujuan wajib dipilih." });
    }

    const prefix = poli.toLowerCase().includes("kia") || poli.toLowerCase().includes("kebidanan") ? "KIA" : "ANK";
    const num = String(Math.floor(100 + Math.random() * 899));
    const kodeAntrean = `${prefix}-${num}`;
    const id = `SIM-${Date.now().toString(36).toUpperCase()}`;
    const createdAt = new Date().toISOString();

    db.prepare(
      "INSERT INTO simrs_reminders (id, kode_antrean, poli, kanal, pesan_ktr, created_at) VALUES (?, ?, ?, ?, 1, ?)"
    ).run(id, kodeAntrean, poli.slice(0, 80), kanal.slice(0, 60), createdAt);

    const record = db.prepare("SELECT * FROM simrs_reminders WHERE id = ?").get(id);
    slaEngine.broadcast("simrs:created", record);
    return res.status(201).json({
      reminder: record,
      pesan_terkirim: `[RS Ibu & Anak — KTR 100%] Tiket ${kodeAntrean} (${poli}). Rumah sakit ini bebas rokok dan vape 100% termasuk area parkir dan ruang tunggu demi melindungi ibu hamil dan anak-anak.`,
    });
  });

  // Modul 3a: Cleaning Patrol & PKRS Referrals
  app.get("/api/patrol", (_req, res) => {
    const logs = db
      .prepare(
        `SELECT p.*, z.nama AS nama_zona
         FROM patrol_logs p
         JOIN zones z ON z.kode = p.kode_zona
         ORDER BY p.created_at DESC
         LIMIT 40`
      )
      .all();
    res.json({ logs });
  });

  app.post("/api/patrol", (req, res) => {
    const kodeZona = typeof req.body?.kode_zona === "string" ? req.body.kode_zona.trim().toUpperCase() : "";
    const shift = typeof req.body?.shift === "string" ? req.body.shift.trim() : "Pagi";
    const temuanPuntung = Math.max(0, Math.min(99, Number.parseInt(req.body?.temuan_puntung ?? "0", 10) || 0));
    const bauAsap = req.body?.bau_asap ? 1 : 0;
    const catatan = typeof req.body?.catatan === "string" ? req.body.catatan.trim().slice(0, 160) : "";

    const zone = db.prepare("SELECT kode FROM zones WHERE kode = ?").get(kodeZona);
    if (!zone) {
      return res.status(404).json({ error: "Zona patroli tidak ditemukan." });
    }

    const id = `PAT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(1).toString("hex").toUpperCase()}`;
    const createdAt = new Date().toISOString();
    db.prepare(
      "INSERT INTO patrol_logs (id, kode_zona, shift, temuan_puntung, bau_asap, catatan, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).run(id, kodeZona, shift.slice(0, 20), temuanPuntung, bauAsap, catatan, createdAt);

    const created = db
      .prepare(
        `SELECT p.*, z.nama AS nama_zona
         FROM patrol_logs p
         JOIN zones z ON z.kode = p.kode_zona
         WHERE p.id = ?`
      )
      .get(id);
    slaEngine.broadcast("patrol:created", created);
    return res.status(201).json({ log: created });
  });

  app.get("/api/pkrs", (_req, res) => {
    const referrals = db.prepare("SELECT * FROM pkrs_referrals ORDER BY created_at DESC LIMIT 40").all();
    res.json({ referrals });
  });

  app.post("/api/pkrs", (req, res) => {
    const poli = typeof req.body?.poli === "string" ? req.body.poli.trim() : "";
    if (!poli) {
      return res.status(400).json({ error: "Poli pemeriksaan wajib diisi." });
    }
    const paparanRumah = req.body?.paparan_rumah ? 1 : 0;
    const rujukanKonseling = req.body?.rujukan_konseling ? 1 : 0;
    const id = `PKRS-${Date.now().toString(36).toUpperCase()}`;
    const createdAt = new Date().toISOString();

    db.prepare(
      "INSERT INTO pkrs_referrals (id, poli, paparan_rumah, rujukan_konseling, created_at) VALUES (?, ?, ?, ?, ?)"
    ).run(id, poli.slice(0, 80), paparanRumah, rujukanKonseling, createdAt);

    const created = db.prepare("SELECT * FROM pkrs_referrals WHERE id = ?").get(id);
    slaEngine.broadcast("pkrs:created", created);
    return res.status(201).json({ referral: created });
  });

  // Modul 3b: Analytics & Zero-PII Audit Dashboard
  app.get("/api/analytics", (_req, res) => {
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

    const patrolStats = db
      .prepare(
        `SELECT COUNT(*) AS total_patroli,
                COALESCE(SUM(temuan_puntung), 0) AS total_puntung
         FROM patrol_logs`
      )
      .get();

    const pkrsStats = db
      .prepare(
        `SELECT COUNT(*) AS total_skrining,
                COALESCE(SUM(rujukan_konseling), 0) AS total_rujukan
         FROM pkrs_referrals`
      )
      .get();

    const simrsStats = db.prepare("SELECT COUNT(*) AS total_pengingat FROM simrs_reminders").get();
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
        totalPatroli: patrolStats.total_patroli,
        totalPuntung: patrolStats.total_puntung,
        totalSkriningPkrs: pkrsStats.total_skrining,
        totalRujukanPkrs: pkrsStats.total_rujukan,
        totalPengingatSimrs: simrsStats.total_pengingat,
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
