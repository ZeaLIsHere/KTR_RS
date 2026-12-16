const crypto = require("node:crypto");

const TOKEN_TTL_SECONDS = 12 * 60 * 60; // 12 jam per shift
const ALLOWED_ROLES = new Set(["ADMIN", "TIM_KTR", "KEAMANAN"]);

/** Hash plaintext password with a random 16-byte salt using scrypt. */
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

/** Verify plaintext password against stored `salt:hash` using constant-time comparison. */
function verifyPassword(password, storedHash) {
  if (typeof storedHash !== "string" || !storedHash.includes(":")) {
    return false;
  }
  const [salt, expectedHex] = storedHash.split(":");
  if (!salt || !expectedHex) return false;
  try {
    const actual = crypto.scryptSync(String(password), salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function toBase64Url(input) {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function fromBase64Url(str) {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (str.length % 4)) % 4);
  return Buffer.from(padded, "base64").toString("utf8");
}

function resolveSigningSecret(db, explicitSecret) {
  if (explicitSecret) return explicitSecret;
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;

  const existing = db.prepare("SELECT value FROM system_meta WHERE key = 'auth_secret'").get();
  if (existing?.value) return existing.value;

  const generated = crypto.randomBytes(32).toString("hex");
  db.prepare("INSERT INTO system_meta (key, value) VALUES ('auth_secret', ?)").run(generated);
  return generated;
}

function seedDefaultStaff(db, initialPassword) {
  db.prepare("DELETE FROM staff_users WHERE username = 'stafpoli'").run();

  const defaultAccounts = [
    {
      id: "USR-ADM-01",
      username: "admin",
      display_name: "Administrator KTR",
      role: "ADMIN",
      unit_label: "Akses Penuh",
    },
    {
      id: "USR-KTR-01",
      username: "timktr",
      display_name: "Tim KTR",
      role: "TIM_KTR",
      unit_label: "Monitoring 3D",
    },
    {
      id: "USR-SEC-01",
      username: "satpam",
      display_name: "Regu Piket Satpam",
      role: "KEAMANAN",
      unit_label: "Pos Keamanan",
    },
  ];

  const pwHash = hashPassword(initialPassword);
  const createdAt = new Date().toISOString();
  const upsert = db.prepare(
    `INSERT INTO staff_users (id, username, display_name, role, unit_label, password_hash, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(username) DO UPDATE SET
       display_name = excluded.display_name,
       role = excluded.role,
       unit_label = excluded.unit_label`
  );
  for (const acc of defaultAccounts) {
    upsert.run(acc.id, acc.username, acc.display_name, acc.role, acc.unit_label, pwHash, createdAt);
  }
}

/** Create Express authentication & role-based authorization service backed by SQLite. */
function createAuthService(db, options = {}) {
  const secret = resolveSigningSecret(db, options.secret);
  const seedPassword = options.seedPassword ?? process.env.DEMO_STAFF_PASSWORD ?? "ktr2026";
  seedDefaultStaff(db, seedPassword);

  function signToken(user) {
    const nowSec = Math.floor(Date.now() / 1000);
    const header = toBase64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
    const payload = toBase64Url(
      JSON.stringify({
        sub: user.id,
        username: user.username,
        role: user.role,
        iat: nowSec,
        exp: nowSec + (options.ttlSeconds ?? TOKEN_TTL_SECONDS),
      })
    );
    const signature = toBase64Url(
      crypto.createHmac("sha256", secret).update(`${header}.${payload}`).digest()
    );
    return `${header}.${payload}.${signature}`;
  }

  function verifyToken(token) {
    if (typeof token !== "string") return null;
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [header, payload, sig] = parts;
    const expectedSig = toBase64Url(
      crypto.createHmac("sha256", secret).update(`${header}.${payload}`).digest()
    );
    const actualBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (actualBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(actualBuf, expectedBuf)) {
      return null;
    }

    try {
      const claims = JSON.parse(fromBase64Url(payload));
      const nowSec = Math.floor(Date.now() / 1000);
      if (!claims?.sub || !claims.exp || claims.exp <= nowSec) return null;

      const user = db
        .prepare(
          "SELECT id, username, display_name, role, unit_label FROM staff_users WHERE id = ?"
        )
        .get(claims.sub);
      if (!user || !ALLOWED_ROLES.has(user.role)) return null;
      return user;
    } catch {
      return null;
    }
  }

  function login(username, password) {
    const normalized = typeof username === "string" ? username.trim().toLowerCase() : "";
    if (!normalized || typeof password !== "string" || !password) {
      return { ok: false, status: 400, error: "Username dan password wajib diisi." };
    }

    const row = db.prepare("SELECT * FROM staff_users WHERE username = ?").get(normalized);
    if (!row || !verifyPassword(password, row.password_hash)) {
      return { ok: false, status: 401, error: "Username atau password petugas tidak sesuai." };
    }

    const user = {
      id: row.id,
      username: row.username,
      display_name: row.display_name,
      role: row.role,
      unit_label: row.unit_label,
    };
    return { ok: true, token: signToken(user), user };
  }

  function authenticateRequest(req, { allowQueryToken = false } = {}) {
    const authHeader = req.get("authorization") || "";
    let token = "";
    if (authHeader.toLowerCase().startsWith("bearer ")) {
      token = authHeader.slice(7).trim();
    } else if (allowQueryToken && typeof req.query?.token === "string") {
      token = req.query.token.trim();
    }
    if (!token) return null;
    return verifyToken(token);
  }

  function requireAuth(opts = {}) {
    return (req, res, next) => {
      const user = authenticateRequest(req, opts);
      if (!user) {
        return res.status(401).json({ error: "Autentikasi petugas diperlukan. Silakan login terlebih dahulu." });
      }
      req.user = user;
      return next();
    };
  }

  function requireRole(allowedRoles) {
    const allowed = new Set(allowedRoles);
    return (req, res, next) => {
      if (!req.user) {
        return res.status(401).json({ error: "Autentikasi petugas diperlukan." });
      }
      if (!allowed.has(req.user.role)) {
        return res.status(403).json({
          error: "Akses ditolak: akun unit Anda tidak memiliki izin melakukan tindakan ini.",
        });
      }
      return next();
    };
  }

  return {
    login,
    authenticateRequest,
    requireAuth,
    requireRole,
  };
}

module.exports = { createAuthService, hashPassword, verifyPassword };
