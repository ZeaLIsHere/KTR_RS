const crypto = require("node:crypto");

const SLA_TARGET_SECONDS = 300; // 5 menit
const VALID_TRANSITIONS = {
  OPEN: new Set(["ACK", "ESCALATED", "CLOSED"]),
  ACK: new Set(["ESCALATED", "CLOSED"]),
  ESCALATED: new Set(["CLOSED"]),
  CLOSED: new Set([]),
};

function createSlaEngine(db) {
  const sseClients = new Set();

  function addSseClient(res) {
    sseClients.add(res);
    return () => sseClients.delete(res);
  }

  function broadcast(eventName, payload) {
    const data = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const res of sseClients) {
      try {
        res.write(data);
      } catch {
        sseClients.delete(res);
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
    return db
      .prepare(
        `SELECT i.*, z.nama AS nama_zona, z.lantai, z.kategori
         FROM incidents i
         JOIN zones z ON z.kode = i.kode_zona
         WHERE i.id = ?`
      )
      .get(id);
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

  function transitionStatus(id, nextStatus, tindakLanjut) {
    const existing = getIncidentById(id);
    if (!existing) {
      return { ok: false, status: 404, error: "Insiden tidak ditemukan." };
    }

    const target = typeof nextStatus === "string" ? nextStatus.trim().toUpperCase() : "";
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
    let durasiSla = existing.durasi_sla_detik;

    if (target === "ACK") {
      ackAt = nowIso;
      durasiSla = elapsedSec;
    } else if (target === "ESCALATED") {
      if (!ackAt) {
        ackAt = nowIso;
        durasiSla = elapsedSec;
      }
      escalatedAt = nowIso;
    } else if (target === "CLOSED") {
      if (!ackAt) {
        ackAt = nowIso;
        durasiSla = elapsedSec;
      }
      closedAt = nowIso;
    }

    const note =
      typeof tindakLanjut === "string" && tindakLanjut.trim()
        ? tindakLanjut.trim().slice(0, 220)
        : existing.tindak_lanjut;

    db.prepare(
      `UPDATE incidents
       SET status = ?, ack_at = ?, escalated_at = ?, closed_at = ?, durasi_sla_detik = ?, tindak_lanjut = ?
       WHERE id = ?`
    ).run(target, ackAt, escalatedAt, closedAt, durasiSla, note, id);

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
  };
}

module.exports = { createSlaEngine, SLA_TARGET_SECONDS };
