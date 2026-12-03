const crypto = require("node:crypto");

const FORBIDDEN_PII_FIELDS = new Set([
  "nama",
  "name",
  "nik",
  "ktp",
  "telepon",
  "phone",
  "hp",
  "no_hp",
  "wa",
  "whatsapp",
  "email",
  "foto",
  "photo",
  "image",
  "gambar",
  "wajah",
  "face",
  "user_id",
  "patient_id",
  "alamat",
]);

const ALLOWED_TYPES = new Set(["ROKOK", "VAPE"]);

function createPrivacyGate(db, options = {}) {
  const windowMs = options.windowMs ?? 5 * 60 * 1000;
  const maxPerWindow = options.maxPerWindow ?? 3;
  const secret = options.secret ?? crypto.randomBytes(32).toString("hex");
  const buckets = new Map();

  function issueSessionToken() {
    const nonce = crypto.randomBytes(16).toString("hex");
    const ts = Date.now().toString(36);
    const sig = crypto.createHmac("sha256", secret).update(`${nonce}.${ts}`).digest("hex").slice(0, 16);
    return `${nonce}.${ts}.${sig}`;
  }

  function hashToken(token) {
    return crypto.createHash("sha256").update(String(token || "anon-default")).digest("hex").slice(0, 24);
  }

  function recordAudit(eventType, kodeZona, detail) {
    const id = `AUD-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
    db.prepare(
      "INSERT INTO privacy_audit_logs (id, event_type, kode_zona, detail, created_at) VALUES (?, ?, ?, ?, ?)"
    ).run(id, eventType, kodeZona || "UNKNOWN", detail, new Date().toISOString());
  }

  function checkRateLimit(tokenKey, kodeZona) {
    const now = Date.now();
    const entry = buckets.get(tokenKey) || [];
    const recent = entry.filter((t) => now - t < windowMs);
    if (recent.length >= maxPerWindow) {
      buckets.set(tokenKey, recent);
      recordAudit(
        "RATE_LIMIT_BLOCK",
        kodeZona,
        "Permintaan berulang dibatasi oleh rate limiter sesi tanpa menyimpan identitas atau IP."
      );
      return false;
    }
    recent.push(now);
    buckets.set(tokenKey, recent);

    // Opportunistic cleanup of expired buckets
    if (buckets.size > 500) {
      for (const [k, times] of buckets.entries()) {
        if (times.every((t) => now - t >= windowMs)) {
          buckets.delete(k);
        }
      }
    }
    return true;
  }

  function validateAnonymousReport(rawBody, sessionToken) {
    if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
      return { ok: false, status: 400, error: "Payload laporan tidak valid." };
    }

    // 1. Reject any forbidden PII or photo fields (ACM 1.6 & ACM 1.2)
    for (const key of Object.keys(rawBody)) {
      const normalizedKey = key.trim().toLowerCase();
      if (FORBIDDEN_PII_FIELDS.has(normalizedKey) && rawBody[key] !== undefined && rawBody[key] !== null && String(rawBody[key]).trim() !== "") {
        recordAudit(
          "PII_REJECTED",
          typeof rawBody.kode_zona === "string" ? rawBody.kode_zona : "UNKNOWN",
          `Field terlarang '${normalizedKey}' ditolak oleh Privacy Gate (Zero-PII).`
        );
        return {
          ok: false,
          status: 400,
          error: `Ditolak Privacy Gate (ACM 1.6): kanal pelaporan anonim tidak menerima field '${normalizedKey}'.`,
        };
      }
    }

    // 2. Validate registered hospital zone
    const kodeZona = typeof rawBody.kode_zona === "string" ? rawBody.kode_zona.trim().toUpperCase() : "";
    if (!kodeZona) {
      return { ok: false, status: 400, error: "Kode zona rumah sakit wajib diisi." };
    }
    const zone = db.prepare("SELECT kode, nama FROM zones WHERE kode = ?").get(kodeZona);
    if (!zone) {
      return { ok: false, status: 404, error: `Kode zona '${kodeZona}' tidak terdaftar di rumah sakit.` };
    }

    // 3. Validate violation type
    const jenis = typeof rawBody.jenis === "string" ? rawBody.jenis.trim().toUpperCase() : "";
    if (!ALLOWED_TYPES.has(jenis)) {
      return { ok: false, status: 400, error: "Jenis pelanggaran harus 'ROKOK' atau 'VAPE'." };
    }

    // 4. Rate limiting using hashed ephemeral session token (never IP)
    const tokenKey = hashToken(sessionToken);
    if (!checkRateLimit(tokenKey, kodeZona)) {
      return {
        ok: false,
        status: 429,
        error: "Terlalu banyak laporan dari sesi yang sama dalam waktu singkat. Tunggu beberapa saat sebelum melapor kembali.",
      };
    }

    // 5. Sanitize optional note (strict whitelist only)
    const catatan =
      typeof rawBody.catatan === "string"
        ? rawBody.catatan.replace(/[\r\n\t]+/g, " ").trim().slice(0, 160)
        : "";

    recordAudit(
      "ZERO_PII_PASS",
      kodeZona,
      "Laporan QR anonim lolos validasi Privacy Gate tanpa IP, identitas, maupun citra."
    );

    return {
      ok: true,
      payload: {
        kode_zona: kodeZona,
        jenis,
        catatan,
      },
    };
  }

  return {
    issueSessionToken,
    validateAnonymousReport,
    recordAudit,
  };
}

module.exports = { createPrivacyGate, FORBIDDEN_PII_FIELDS };
