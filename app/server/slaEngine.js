const crypto = require("node:crypto");

const SLA_TARGET_SECONDS = 300; // 5 menit
const VALID_TRANSITIONS = {
  OPEN: new Set(["ACK", "ESCALATED", "CLOSED"]),
  ACK: new Set(["ESCALATED", "CLOSED"]),
  ESCALATED: new Set(["CLOSED"]),
  CLOSED: new Set([]),
};

function toStatus3d(status) {
  if (status === "CLOSED") return "selesai";
  if (status === "ACK" || status === "ESCALATED") return "ditangani";
  return "baru";
}

function normalizeTargetStatus(input) {
  const raw = typeof input === "string" ? input.trim() : "";
  const lower = raw.toLowerCase();
  if (lower === "ditangani") return "ACK";
  if (lower === "selesai") return "CLOSED";
  if (lower === "baru") return "OPEN";
  return raw.toUpperCase();
}

function enrichIncident(row) {
  if (!row) return null;
  const zoneSlug = row.zone_id || String(row.kode_zona || "").toLowerCase().replace(/_/g, "-");
  return {
    ...row,
    laporan_id: row.id,
    zone_id: zoneSlug,
    mesh_name: zoneSlug ? `zone_${zoneSlug}` : null,
    status_3d: toStatus3d(row.status),
  };
}

function createSlaEngine(db) {
  const sseClients = new Set();

  function addSseClient(res, role = "ADMIN") {
    const client = { res, role };
    sseClients.add(client);
    return () => sseClients.delete(client);
  }

  function shouldDeliverEvent(role, eventName, payload) {
    if (role !== "KEAMANAN") return true;
    if (eventName === "incident:created") return false;
    if (eventName === "incident:updated") {
      return payload?.status === "ESCALATED" || (payload?.status === "CLOSED" && Boolean(payload?.escalated_at));
    }
    return true;
  }

  function broadcast(eventName, payload) {
    const data = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of sseClients) {
      if (!shouldDeliverEvent(client.role, eventName, payload)) continue;
      try {
        client.res.write(data);
      } catch {
        sseClients.delete(client);
      }
    }
  }

  function generateIncidentId() {
    const d = new Date();
    const stamp = d.toISOString().slice(0, 10).replace(/-/g, "");
    const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
    return `INC-${stamp}-${rand}`;
  }

  function getIncidentById(id) {
    const row = db
      .prepare(
        `SELECT i.*, z.nama AS nama_zona, z.lantai, z.lantai_num, z.kategori, z.zone_id
         FROM incidents i
         JOIN zones z ON z.kode = i.kode_zona
         WHERE i.id = ?`
      )
      .get(id);
    return enrichIncident(row);
  }

  function createIncident({ kode_zona, sumber, jenis, catatan }) {
    const id = generateIncidentId();
    const createdAt = new Date().toISOString();
    db.prepare(
      `INSERT INTO incidents (id, kode_zona, sumber, jenis, catatan, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'OPEN', ?)`
    ).run(id, kode_zona, sumber, jenis, catatan || "", createdAt);

    const created = getIncidentById(id);
    broadcast("incident:created", created);
    return created;
  }

  function transitionStatus(id, nextStatus, tindakLanjut, handledBy) {
    const existing = getIncidentById(id);
    if (!existing) {
      return { ok: false, status: 404, error: "Insiden tidak ditemukan." };
    }

    const target = normalizeTargetStatus(nextStatus);
    const allowed = VALID_TRANSITIONS[existing.status];
    if (!allowed || !allowed.has(target)) {
      return {
        ok: false,
        status: 400,
        error: `Transisi status dari '${existing.status}' ke '${target}' tidak diizinkan.`,
      };
    }

    const nowIso = new Date().toISOString();
    const createdMs = Date.parse(existing.created_at);
    const elapsedSec = Math.max(1, Math.round((Date.now() - createdMs) / 1000));

    let ackAt = existing.ack_at;
    let escalatedAt = existing.escalated_at;
    let closedAt = existing.closed_at;
    let ditanganiPada = existing.ditangani_pada;
    let selesaiPada = existing.selesai_pada;
    let durasiSla = existing.durasi_sla_detik;

    if (target === "ACK") {
      ackAt = nowIso;
      ditanganiPada = ditanganiPada || nowIso;
      durasiSla = elapsedSec;
    } else if (target === "ESCALATED") {
      if (!ackAt) {
        ackAt = nowIso;
        durasiSla = elapsedSec;
      }
      ditanganiPada = ditanganiPada || nowIso;
      escalatedAt = nowIso;
    } else if (target === "CLOSED") {
      if (!ackAt) {
        ackAt = nowIso;
        durasiSla = elapsedSec;
      }
      ditanganiPada = ditanganiPada || nowIso;
      closedAt = nowIso;
      selesaiPada = nowIso;
    }

    const note =
      typeof tindakLanjut === "string" && tindakLanjut.trim()
        ? tindakLanjut.trim().slice(0, 220)
        : existing.tindak_lanjut;

    const actor =
      typeof handledBy === "string" && handledBy.trim()
        ? handledBy.trim().slice(0, 80)
        : existing.ditangani_oleh || "Regu Piket Keamanan";

    db.prepare(
      `UPDATE incidents
       SET status = ?, ack_at = ?, escalated_at = ?, closed_at = ?,
           ditangani_oleh = ?, ditangani_pada = ?, selesai_pada = ?,
           durasi_sla_detik = ?, tindak_lanjut = ?
       WHERE id = ?`
    ).run(target, ackAt, escalatedAt, closedAt, actor, ditanganiPada, selesaiPada, durasiSla, note, id);

    const updated = getIncidentById(id);
    broadcast("incident:updated", updated);
    return { ok: true, incident: updated };
  }

  return {
    SLA_TARGET_SECONDS,
    addSseClient,
    broadcast,
    createIncident,
    transitionStatus,
    getIncidentById,
    enrichIncident,
  };
}

module.exports = { createSlaEngine, SLA_TARGET_SECONDS, toStatus3d, normalizeTargetStatus, enrichIncident };
