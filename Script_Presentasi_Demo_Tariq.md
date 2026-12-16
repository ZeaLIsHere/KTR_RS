# Script Presentasi Demo Aplikasi (Tariq Rahmadari — Kelompok X2)

- **Topik:** Sistem Pelaporan & Pemantauan Kawasan Tanpa Rokok (KTR) Rumah Sakit Berbasis Denah 3D Real-Time
- **Pembagian Peran:** Teguh Liandy (*Executive Summary* / Laporan Singkat) -> **Tariq Rahmadari (Demo Program: Arsitektur, Fitur, & Back-End)**
- **Batas Waktu:** Maksimal **4 menit (`04:00`)**
- **Dosen Pengampu:** Dr. Eng Ade Candra, S.T., M.Kom.

---

## Persiapan Tab Sebelum Giliran Mulai

Siapkan 3 tab agar transisi cepat dan tidak habis waktu *loading*:

1. **Tab 1:** Dashboard Denah 3D (`/`) — klik sekali di area halaman agar izin audio peringatan browser aktif.
2. **Tab 2:** Form QR Anonim (`/lapor?zona=LOBI_KELUARGA_L1`).
3. **Tab 3 (VS Code / Terminal):** File `app/server/privacyGate.js`, `app/server/slaEngine.js`, `app/server/db.js`, dan hasil terminal `npm test` (`4/4` lulus).

---

## Ringkasan Porsi Waktu

| Rentang Waktu | Durasi | Fokus Materi |
| :--- | :---: | :--- |
| `00:00 – 00:40` | 40 detik | Transisi dari Teguh & Arsitektur 3 Lapisan |
| `00:40 – 01:55` | 1 menit 15 detik | *Live Demo* Fitur 1: Form QR Anonim (`/lapor`) & Denah 3D Real-Time (`/`) |
| `01:55 – 02:50` | 55 detik | *Live Demo* Fitur 2: Piket SLA (`/satpam`), Analitik & Audit KTR (`/dashboard`), & Poster QR (`/qr-poster`) |
| `02:50 – 03:50` | 1 menit | Bedah *Back-End* (`privacyGate.js`, `slaEngine.js`, `db.js`) & Bukti Uji Otomatis |
| `03:50 – 04:00` | 10 detik | Penutup |

---

## Naskah Presentasi (`00:00 – 04:00`)

### `00:00 – 00:40` | Transisi & Arsitektur Sistem (40 detik)

> "Terima kasih Teguh. Sekarang saya lanjutkan ke **demo aplikasi**, mencakup **arsitektur, fitur utama, dan cara kerja *back-end*-nya**.
>
> Secara arsitektur, aplikasi ini terdiri dari tiga lapisan:
> - Pertama, *front-end* memakai **React, TypeScript, Vite, dan Three.js / React Three Fiber** untuk antarmuka serta model gedung 3D `rs-ktr.glb`.
> - Kedua, *back-end* berbasis **Express 5** yang menjalankan **Privacy Gate**, mesin pelacak **SLA**, serta *streaming real-time* lewat **Server-Sent Events (`/api/stream`)**.
> - Ketiga, penyimpanan **SQLite mode WAL**, dengan konfigurasi *deploy* terpisah antara **Vercel** untuk *client* dan **Railway** untuk *server*."

---

### `00:40 – 01:55` | Live Demo Fitur 1: QR Anonim & Denah 3D Real-Time (1 menit 15 detik)

**`[Aksi Layar]`** *Buka **Tab 2** (`/lapor?zona=LOBI_KELUARGA_L1`).*

> "Kita mulai dari sisi pengunjung. Setelah memindai poster QR di ruangan—misalnya di **Lobi & Ruang Tunggu Keluarga**—pengunjung langsung masuk ke halaman `/lapor` **tanpa login**. Lihat inputnya: hanya lokasi zona, pilihan **Rokok** atau **Vape**, dan catatan opsional. **Tidak ada input nama, NIK, nomor HP, atau unggah foto**.

**`[Aksi Layar]`** *Pilih `Vape / Rokok Elektrik`, lalu klik **Kirim Laporan Anonim**.*

> Saya pilih **Vape**, lalu kirim laporan anonim. Laporan langsung tercatat dengan kode insiden tanpa menyimpan identitas pelapor.

**`[Aksi Layar]`** *Langsung pindah ke **Tab 1** (Dashboard `/`) **TANPA** menekan refresh.*

> Sekarang pindah ke layar ruang kontrol petugas. **Tanpa *refresh* halaman**, berkat **SSE `/api/stream`**, zona `zone_lobby-lt1` di Denah 3D langsung **menyala merah berkedip**, kamera otomatis mengarah ke titik tersebut, label `<Html>` muncul, dan *badge* laporan aktif bertambah.

**`[Aksi Layar]`** *Klik zona merah pada 3D -> klik **Tandai Ditangani** -> tunggu 1 detik -> klik **Selesai**.*

> Petugas cukup mengeklik zona merah, lalu menekan **Tandai Ditangani**—status berubah menjadi `ACK`, warnanya menjadi **kuning**, dan durasi tanggap SLA tercatat. Setelah pelanggar diarahkan keluar, petugas menekan **Selesai** dan zona kembali normal.

**`[Aksi Layar]`** *Klik cepat **Lantai 1**, **Lantai 2**, lalu klik **Tampilan 2D** dan kembalikan ke **3D**.*

> Kami juga menyediakan **filter per lantai** agar lantai atas tidak menutupi lantai bawah, serta tombol **Tampilan 2D (*fallback*)** apabila perangkat petugas tidak mendukung WebGL."

---

### `01:55 – 02:50` | Live Demo Fitur 2: Piket SLA, Analitik Audit KTR & Poster QR (55 detik)

**`[Aksi Layar]`** *Klik menu **Piket keamanan & SLA** (`/satpam`).*

> "Berikutnya di menu **Piket Keamanan & SLA**, petugas memantau *timer countdown* target **5 menit**, tombol eskalasi 4 tahap (`ACK`, `ESCALATED`, `CLOSED`), formulir **input cepat staf poli/kebersihan** jika petugas menemukan pelanggaran langsung di area, serta riwayat penanganan selesai beserta durasi SLA-nya.

**`[Aksi Layar]`** *Klik **Analitik & audit KTR** (`/dashboard`), scroll ke tabel Rekam Insiden & Log Audit.*

> Di menu **Analitik & Audit KTR**, manajemen memantau persentase kepatuhan SLA, rata-rata waktu tanggap, sebaran pelanggaran per zona, peta jam rawan 24 jam, serta dua tabel pembuktian etika: **Rekam Insiden Zero-PII** (kolom identitas pelapor `NULL`) dan **Log Audit Privacy Gate**.

**`[Aksi Layar]`** *Klik menu **Poster QR zona** (`/qr-poster`).*

> Terakhir di **Poster QR Zona**, kode QR tiap ruangan dibuat otomatis mengikuti alamat *host* aktif dan siap dicetak untuk dipasang di ruang tunggu maupun poli."

---

### `02:50 – 03:50` | Bedah Back-End & Pengujian (1 menit)

**`[Aksi Layar]`** *Pindah ke **Tab 3** (tunjukkan `privacyGate.js`, `slaEngine.js`, `db.js` atau terminal `npm test`).*

> "Terakhir di sisi *back-end*, ada dua komponen inti yang menjaga etika dan keandalan sistem:
>
> 1. **Privacy Gate (`privacyGate.js`)** sebagai *defense-in-depth*. Meski form UI tidak meminta nama atau foto, endpoint `POST /api/incidents` bersifat publik sehingga bisa ditembak langsung lewat *script* atau `curl`. Karena itu, `FORBIDDEN_PII_FIELDS` di server memblokir keras field seperti `nama`, `nik`, `hp`, `email`, atau `foto` dengan **HTTP 400** dan mencatat `PII_REJECTED` ke tabel `privacy_audit_logs`. Untuk menahan spam tanpa melacak IP, `/api/session-token` membuat token `HMAC-SHA256` yang di-*hash* guna membatasi maksimal **3 laporan per 5 menit (HTTP 429)**.
> 2. **SLA Engine (`slaEngine.js`) & Database (`db.js`)**: setiap insiden melewati status `OPEN -> ACK -> ESCALATED -> CLOSED` yang dipetakan dua arah ke status 3D (`baru`, `ditangani`, `selesai`). Keenam zona di tabel `zones` SQLite dipetakan dinamis ke mesh 3D memakai `zone_id` tanpa *hardcode* koordinat. Seluruh alur privasi, *rate limit*, SLA, dan endpoint 3D ini sudah terverifikasi lewat uji otomatis `privacy.test.js` dengan hasil **4 dari 4 tes lulus**."

---

### `03:50 – 04:00` | Penutup (10 detik)

> "Sekian demo aplikasi dari saya mewakili Kelompok X2. Terima kasih atas perhatian Bapak dosen dan rekan-rekan, kami siap menerima pertanyaan."

---

## Catatan Taktis Saat Presentasi

- Jika koneksi atau *loading* browser agak lambat ketika memasuki menit `02:30`, persingkat bagian `/qr-poster` menjadi 1 kalimat agar porsi **Back-End (`02:50–03:50`)** tetap utuh.
- Jika dosen bertanya *"Kenapa ada Privacy Gate kalau di form web memang tidak ada input nama/foto?"*: jawab singkat bahwa validasi UI bisa dilewati lewat `curl`/Postman ke `POST /api/incidents`, sehingga backend wajib menegakkan blokir Zero-PII (`HTTP 400`) + audit log sebagai *defense-in-depth*.
