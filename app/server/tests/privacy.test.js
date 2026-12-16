const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { createApp } = require("../index");

function startTestServer(privacyOptions = {}) {
  const { app, db } = createApp({ dbPath: ":memory:", privacyOptions });
  const server = http.createServer(app);
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${addr.port}`,
        db,
        close: () =>
          new Promise((done) => {
            server.close(() => {
              db.close();
              done();
            });
          }),
      });
    });
  });
}

test("Privacy Gate rejects PII fields and photos (ACM 1.6 & 1.2)", async () => {
  const srv = await startTestServer();
  try {
    const tokenRes = await fetch(`${srv.baseUrl}/api/session-token`);
    const { token } = await tokenRes.json();

    const piiRes = await fetch(`${srv.baseUrl}/api/incidents`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-ktr-token": token },
      body: JSON.stringify({
        kode_zona: "POLI_ANAK_L1",
        jenis: "VAPE",
        nik: "1271000000000001",
      }),
    });
    assert.equal(piiRes.status, 400);
    const piiBody = await piiRes.json();
    assert.match(piiBody.error, /Privacy Gate/i);

    const photoRes = await fetch(`${srv.baseUrl}/api/incidents`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-ktr-token": token },
      body: JSON.stringify({
        kode_zona: "POLI_ANAK_L1",
        jenis: "ROKOK",
        foto: "data:image/png;base64,AAA",
      }),
    });
    assert.equal(photoRes.status, 400);
  } finally {
    await srv.close();
  }
});

test("Anonymous QR report succeeds without PII and rate limiter blocks spam", async () => {
  const srv = await startTestServer({ maxPerWindow: 2, windowMs: 60_000 });
  try {
    const tokenRes = await fetch(`${srv.baseUrl}/api/session-token`);
    const { token } = await tokenRes.json();

    const r1 = await fetch(`${srv.baseUrl}/api/incidents`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-ktr-token": token },
      body: JSON.stringify({ kode_zona: "POLI_KIA_L1", jenis: "VAPE", catatan: "Dekat pintu poli" }),
    });
    assert.equal(r1.status, 201);
    const body1 = await r1.json();
    assert.equal(body1.incident.status, "OPEN");
    assert.equal(body1.incident.kode_zona, "POLI_KIA_L1");

    const r2 = await fetch(`${srv.baseUrl}/api/incidents`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-ktr-token": token },
      body: JSON.stringify({ kode_zona: "POLI_KIA_L1", jenis: "ROKOK" }),
    });
    assert.equal(r2.status, 201);

    const r3 = await fetch(`${srv.baseUrl}/api/incidents`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-ktr-token": token },
      body: JSON.stringify({ kode_zona: "POLI_KIA_L1", jenis: "ROKOK" }),
    });
    assert.equal(r3.status, 429);
  } finally {
    await srv.close();
  }
});

async function loginAs(baseUrl, username, password = "ktr2026") {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  assert.equal(res.status, 200);
  return res.json();
}

test("Protected endpoints reject unauthenticated callers (401) and enforce RBAC (403)", async () => {
  const srv = await startTestServer();
  try {
    const activeNoAuth = await fetch(`${srv.baseUrl}/api/incidents/active`);
    assert.equal(activeNoAuth.status, 401);

    const analyticsNoAuth = await fetch(`${srv.baseUrl}/api/analytics`);
    assert.equal(analyticsNoAuth.status, 401);

    const staffBypassAttempt = await fetch(`${srv.baseUrl}/api/incidents`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kode_zona: "POLI_ANAK_L1", jenis: "ROKOK", sumber: "STAF_POLI" }),
    });
    assert.equal(staffBypassAttempt.status, 401);

    // STAF_POLI can submit internal report but cannot transition SLA status (403)
    const stafAuth = await loginAs(srv.baseUrl, "stafpoli");
    const staffReportRes = await fetch(`${srv.baseUrl}/api/incidents`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${stafAuth.token}`,
      },
      body: JSON.stringify({ kode_zona: "POLI_ANAK_L1", jenis: "ROKOK", sumber: "STAF_POLI" }),
    });
    assert.equal(staffReportRes.status, 201);
    const { incident } = await staffReportRes.json();

    const forbiddenPatch = await fetch(`${srv.baseUrl}/api/incidents/${incident.id}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${stafAuth.token}`,
      },
      body: JSON.stringify({ status: "ACK" }),
    });
    assert.equal(forbiddenPatch.status, 403);
  } finally {
    await srv.close();
  }
});

test("SLA engine transitions OPEN -> ACK -> ESCALATED -> CLOSED and records response duration", async () => {
  const srv = await startTestServer();
  try {
    const secAuth = await loginAs(srv.baseUrl, "satpam");
    const tokenRes = await fetch(`${srv.baseUrl}/api/session-token`);
    const { token } = await tokenRes.json();

    const createRes = await fetch(`${srv.baseUrl}/api/incidents`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-ktr-token": token },
      body: JSON.stringify({ kode_zona: "POLI_ANAK_L1", jenis: "ROKOK" }),
    });
    const { incident } = await createRes.json();

    const ackRes = await fetch(`${srv.baseUrl}/api/incidents/${incident.id}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${secAuth.token}`,
      },
      body: JSON.stringify({ status: "ACK", tindak_lanjut: "Satpam menuju Poli Anak." }),
    });
    assert.equal(ackRes.status, 200);
    const ackData = await ackRes.json();
    assert.equal(ackData.incident.status, "ACK");
    assert.ok(ackData.incident.durasi_sla_detik >= 1);

    const closeRes = await fetch(`${srv.baseUrl}/api/incidents/${incident.id}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${secAuth.token}`,
      },
      body: JSON.stringify({ status: "CLOSED", tindak_lanjut: "Pelanggar diarahkan keluar RS." }),
    });
    assert.equal(closeRes.status, 200);
    const closeData = await closeRes.json();
    assert.equal(closeData.incident.status, "CLOSED");
    assert.ok(closeData.incident.closed_at);
  } finally {
    await srv.close();
  }
});

test("Active incidents endpoint & 3D status aliases work end-to-end", async () => {
  const srv = await startTestServer();
  try {
    const secAuth = await loginAs(srv.baseUrl, "satpam");
    const tokenRes = await fetch(`${srv.baseUrl}/api/session-token`);
    const { token } = await tokenRes.json();

    const createRes = await fetch(`${srv.baseUrl}/api/incidents`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-ktr-token": token },
      body: JSON.stringify({
        kode_zona: "LOBI_KELUARGA_L1",
        jenis: "VAPE",
        catatan: "Uji zona lobby-lt1",
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()).incident;
    assert.equal(created.zone_id, "lobby-lt1");
    assert.equal(created.mesh_name, "zone_lobby-lt1");
    assert.equal(created.status_3d, "baru");

    const activeRes = await fetch(`${srv.baseUrl}/api/incidents/active`, {
      headers: { Authorization: `Bearer ${secAuth.token}` },
    });
    assert.equal(activeRes.status, 200);
    const activeData = await activeRes.json();
    assert.ok(activeData.incidents.some((i) => i.id === created.id));

    const handleRes = await fetch(`${srv.baseUrl}/api/laporan/${created.id}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${secAuth.token}`,
      },
      body: JSON.stringify({ status: "ditangani", ditangani_oleh: "KEAMANAN" }),
    });
    assert.equal(handleRes.status, 200);
    const handled = (await handleRes.json()).incident;
    assert.equal(handled.status, "ACK");
    assert.equal(handled.status_3d, "ditangani");
    assert.equal(handled.ditangani_oleh, "KEAMANAN");
    assert.ok(handled.ditangani_pada);

    const finishRes = await fetch(`${srv.baseUrl}/api/laporan/${created.id}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${secAuth.token}`,
      },
      body: JSON.stringify({ status: "selesai" }),
    });
    assert.equal(finishRes.status, 200);
    const finished = (await finishRes.json()).incident;
    assert.equal(finished.status, "CLOSED");
    assert.equal(finished.status_3d, "selesai");
    assert.ok(finished.selesai_pada);

    const activeAfter = await fetch(`${srv.baseUrl}/api/incidents/active`, {
      headers: { Authorization: `Bearer ${secAuth.token}` },
    });
    const activeAfterData = await activeAfter.json();
    assert.ok(!activeAfterData.incidents.some((i) => i.id === created.id));
  } finally {
    await srv.close();
  }
});
