const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

const DEFAULT_ZONES = [
  { kode: "POLI_KIA_L1", zone_id: "poli-kia-lt1", nama: "Poli Kebidanan & KIA", lantai: "Lantai 1", lantai_num: 1, kategori: "Zona Prioritas", prioritas: 1, sensor_aktif: 0 },
  { kode: "POLI_ANAK_L1", zone_id: "poli-anak-lt1", nama: "Poli Anak & Imunisasi", lantai: "Lantai 1", lantai_num: 1, kategori: "Zona Prioritas", prioritas: 1, sensor_aktif: 0 },
  { kode: "IGD_ANAK_L1", zone_id: "igd-anak-lt1", nama: "IGD Anak & Triase", lantai: "Lantai 1", lantai_num: 1, kategori: "Zona Prioritas", prioritas: 1, sensor_aktif: 0 },
  { kode: "PERINATOLOGI_L2", zone_id: "perinatologi-lt2", nama: "Rawat Anak & Perinatologi", lantai: "Lantai 2", lantai_num: 2, kategori: "Zona Prioritas", prioritas: 1, sensor_aktif: 0 },
  { kode: "LOBI_KELUARGA_L1", zone_id: "lobby-lt1", nama: "Lobi & Ruang Tunggu Keluarga", lantai: "Lantai 1", lantai_num: 1, kategori: "Area Umum RS", prioritas: 1, sensor_aktif: 0 },
  { kode: "TOILET_TANGGA_L1", zone_id: "toilet-tangga-lt1", nama: "Toilet & Tangga Darurat Timur", lantai: "Lantai 1", lantai_num: 1, kategori: "Ruang Tertutup", prioritas: 0, sensor_aktif: 1 },
];

function ensureColumn(db, tableName, columnName, definition) {
  const columns = db.prepare(`PRAGMA table_info(${tableName})`).all();
  if (!columns.some((col) => col.name === columnName)) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`);
  }
}

function runMigrations(db) {
  ensureColumn(db, "zones", "zone_id", "TEXT");
  ensureColumn(db, "zones", "lantai_num", "INTEGER NOT NULL DEFAULT 1");

  ensureColumn(db, "incidents", "ditangani_oleh", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "incidents", "ditangani_pada", "TEXT");
  ensureColumn(db, "incidents", "selesai_pada", "TEXT");
  ensureColumn(db, "incidents", "foto_url", "TEXT");

  const updateZoneMeta = db.prepare(
    "UPDATE zones SET zone_id = COALESCE(NULLIF(zone_id, ''), ?), lantai_num = ? WHERE kode = ?"
  );
  for (const z of DEFAULT_ZONES) {
    updateZoneMeta.run(z.zone_id, z.lantai_num, z.kode);
  }

  db.exec(`
    UPDATE incidents
    SET ditangani_pada = COALESCE(ditangani_pada, ack_at),
        selesai_pada = COALESCE(selesai_pada, closed_at),
        ditangani_oleh = CASE
          WHEN status != 'OPEN' AND (ditangani_oleh IS NULL OR ditangani_oleh = '') THEN 'Regu Piket Keamanan'
          ELSE ditangani_oleh
        END
  `);
}

function createDatabase(dbPath = path.join(__dirname, "ktr.db")) {
  const db = new DatabaseSync(dbPath);

  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS zones (
      kode TEXT PRIMARY KEY,
      nama TEXT NOT NULL,
      lantai TEXT NOT NULL,
      kategori TEXT NOT NULL,
      prioritas INTEGER NOT NULL DEFAULT 1,
      sensor_aktif INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS incidents (
      id TEXT PRIMARY KEY,
      kode_zona TEXT NOT NULL REFERENCES zones(kode),
      sumber TEXT NOT NULL,
      jenis TEXT NOT NULL,
      catatan TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      ack_at TEXT,
      escalated_at TEXT,
      closed_at TEXT,
      durasi_sla_detik INTEGER,
      tindak_lanjut TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS privacy_audit_logs (
      id TEXT PRIMARY KEY,
      event_type TEXT NOT NULL,
      kode_zona TEXT NOT NULL,
      detail TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS system_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS staff_users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      role TEXT NOT NULL,
      unit_label TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  runMigrations(db);
  seedInitialData(db);
  return db;
}

function seedInitialData(db) {
  const zoneCount = db.prepare("SELECT COUNT(*) AS cnt FROM zones").get().cnt;
  if (zoneCount === 0) {
    const insertZone = db.prepare(
      "INSERT INTO zones (kode, zone_id, nama, lantai, lantai_num, kategori, prioritas, sensor_aktif) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    );
    for (const z of DEFAULT_ZONES) {
      insertZone.run(z.kode, z.zone_id, z.nama, z.lantai, z.lantai_num, z.kategori, z.prioritas, z.sensor_aktif);
    }
  }

  const incidentCount = db.prepare("SELECT COUNT(*) AS cnt FROM incidents").get().cnt;
  if (incidentCount === 0) {
    const now = Date.now();
    const min = 60 * 1000;
    const hour = 60 * min;

    const sampleIncidents = [
      {
        id: "INC-20261204-001",
        kode_zona: "LOBI_KELUARGA_L1",
        sumber: "QR_ANONIM",
        jenis: "VAPE",
        catatan: "Pengantar pasien menggunakan vape dekat pintu keluar lobi.",
        status: "CLOSED",
        created_at: new Date(now - 52 * hour).toISOString(),
        ack_at: new Date(now - 52 * hour + 138 * 1000).toISOString(),
        escalated_at: null,
        closed_at: new Date(now - 52 * hour + 260 * 1000).toISOString(),
        durasi_sla_detik: 138,
        tindak_lanjut: "Teguran persuasif oleh petugas keamanan; pelanggar keluar area RS.",
      },
      {
        id: "INC-20261204-002",
        kode_zona: "POLI_ANAK_L1",
        sumber: "QR_ANONIM",
        jenis: "ROKOK",
        catatan: "Asap rokok tercium dari selasar luar Poli Anak.",
        status: "CLOSED",
        created_at: new Date(now - 30 * hour).toISOString(),
        ack_at: new Date(now - 30 * hour + 185 * 1000).toISOString(),
        escalated_at: null,
        closed_at: new Date(now - 30 * hour + 290 * 1000).toISOString(),
        durasi_sla_detik: 185,
        tindak_lanjut: "Diarahkan keluar gerbang utama tanpa konfrontasi.",
      },
      {
        id: "INC-20261204-003",
        kode_zona: "TOILET_TANGGA_L1",
        sumber: "STAF_POLI",
        jenis: "VAPE",
        catatan: "Petugas kebersihan melaporkan bau uap vape di area tangga darurat timur.",
        status: "CLOSED",
        created_at: new Date(now - 18 * hour).toISOString(),
        ack_at: new Date(now - 18 * hour + 210 * 1000).toISOString(),
        escalated_at: null,
        closed_at: new Date(now - 18 * hour + 340 * 1000).toISOString(),
        durasi_sla_detik: 210,
        tindak_lanjut: "Pemeriksaan fisik area oleh satpam dan ventilasi ulang.",
      },
      {
        id: "INC-20261204-004",
        kode_zona: "POLI_KIA_L1",
        sumber: "STAF_POLI",
        jenis: "ROKOK",
        catatan: "Pengantar ibu hamil merokok di bangku taman samping ruang tunggu KIA.",
        status: "CLOSED",
        created_at: new Date(now - 6 * hour).toISOString(),
        ack_at: new Date(now - 6 * hour + 115 * 1000).toISOString(),
        escalated_at: new Date(now - 6 * hour + 200 * 1000).toISOString(),
        closed_at: new Date(now - 6 * hour + 310 * 1000).toISOString(),
        durasi_sla_detik: 115,
        tindak_lanjut: "Eskalasi satpam; pelanggar menerima peringatan tertulis dan keluar area RS.",
      },
      {
        id: "INC-20261204-005",
        kode_zona: "IGD_ANAK_L1",
        sumber: "QR_ANONIM",
        jenis: "VAPE",
        catatan: "Pengguna vape di area parkir ambulans dekat pintu IGD Anak.",
        status: "ACK",
        created_at: new Date(now - 2 * min).toISOString(),
        ack_at: new Date(now - 45 * 1000).toISOString(),
        escalated_at: null,
        closed_at: null,
        durasi_sla_detik: 75,
        tindak_lanjut: "Petugas piket sedang menuju lokasi untuk teguran persuasif.",
      },
    ];

    const insertInc = db.prepare(`
      INSERT INTO incidents (
        id, kode_zona, sumber, jenis, catatan, status,
        created_at, ack_at, escalated_at, closed_at, durasi_sla_detik, tindak_lanjut
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const i of sampleIncidents) {
      insertInc.run(
        i.id, i.kode_zona, i.sumber, i.jenis, i.catatan, i.status,
        i.created_at, i.ack_at, i.escalated_at, i.closed_at, i.durasi_sla_detik, i.tindak_lanjut
      );
    }

    const insertAudit = db.prepare(`
      INSERT INTO privacy_audit_logs (id, event_type, kode_zona, detail, created_at)
      VALUES (?, ?, ?, ?, ?)
    `);
    insertAudit.run("AUD-001", "ZERO_PII_PASS", "LOBI_KELUARGA_L1", "Laporan QR diterima tanpa IP, identitas, atau lampiran citra.", new Date(now - 52 * hour).toISOString());
    insertAudit.run("AUD-002", "ZERO_PII_PASS", "POLI_ANAK_L1", "Laporan QR diterima tanpa IP, identitas, atau lampiran citra.", new Date(now - 30 * hour).toISOString());
  }
}

module.exports = { createDatabase, DEFAULT_ZONES };
