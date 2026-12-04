# Sistem Terpadu Kawasan Tanpa Rokok & Vape Rumah Sakit (KTR RS)

Tugas Akhir Mata Kuliah Etika Profesi — **Tariq Rahmadari (241401021)** & **Teguh Liandy (251401111)**.

## Isi Repositori
- `Perancangan_Sistem_Kawasan_Tanpa_Rokok_di_Rumah_Sakit.docx` — Laporan perancangan sistem (Times New Roman 12 pt, 1 kolom).
- `app/` — Aplikasi web 3 modul berbasis **React + TypeScript (Vite) + Three.js (R3F) + Express + SQLite (`node:sqlite`) + SSE**:
  - **Dashboard Denah 3D Rumah Sakit & Alert Real-Time** (`/`)
  - **Pelaporan QR Code Anonim** (`/lapor?zona=...`) & **Poster QR Zona** (`/qr-poster`)
  - **Meja Piket Keamanan & Pelacakan SLA 5 Menit** (`/satpam`)
  - **Patroli Kebersihan, Konseling PKRS & Pengingat SIMRS** (`/patroli`)
  - **Analitik Titik Rawan & Audit Zero-PII** (`/dashboard`)

## Deploy Produksi (Frontend Vercel + Backend Railway)

1. **Deploy Backend (`app/`) ke Railway**:
   - Buat *New Project* → *Deploy from GitHub repo* (`ZeaLIsHere/KTR_RS`).
   - Pada *Service Settings*, atur **Root Directory** ke `app` (otomatis membaca [railway.toml](app/railway.toml) dan `.node-version`).
   - *(Opsional agar data SQLite permanen saat redeploy)* Tambahkan **Volume** yang di-mount ke `/data`, lalu isi variable **`DB_PATH=/data/ktr.db`**.
   - Aktifkan **Generate Domain** di tab *Networking* Railway dan salin URL publiknya (mis. `https://ktr-rs-production.up.railway.app`).
2. **Deploy Frontend (`app/client`) ke Vercel**:
   - Import repo GitHub ini di Vercel dengan **Root Directory:** `app/client`.
   - Tambahkan *Environment Variable* **`VITE_API_URL`** = URL publik Railway Anda (tanpa garis miring di akhir).
   - File `app/client/vercel.json` otomatis menangani SPA routing (`/lapor?zona=...`, `/patroli`, dll.).
   - Setelah live, buka `/qr-poster` dari domain Vercel Anda sehingga kode QR otomatis mengarah ke domain Vercel dan tersambung ke backend Railway secara real-time saat dipindai HP.

## Menjalankan Aplikasi Secara Lokal
Prasyarat: **Node.js 22+** (memiliki `node:sqlite` bawaan).

```bash
cd app
npm install
npm --prefix client install
npm run build
npm test
npm start
```

Buka `http://localhost:3001` di browser. (PIN buka kunci terminal petugas internal: `2414`.)
