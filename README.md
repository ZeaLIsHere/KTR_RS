# Sistem Terpadu Kawasan Tanpa Rokok & Vape Rumah Sakit (KTR RS)

Tugas Akhir Mata Kuliah Etika Profesi — **Tariq Rahmadari (241401021)** & **Teguh**.

## Isi Repositori
- `Perancangan_Sistem_Kawasan_Tanpa_Rokok_di_Rumah_Sakit.docx` — Laporan perancangan sistem (Times New Roman 12 pt, 1 kolom).
- `app/` — Aplikasi web 3 modul berbasis **React + TypeScript (Vite) + Express + SQLite (`node:sqlite`) + SSE**:
  - **Pengingat Pra-Kunjungan SIMRS** (`/antrean`)
  - **Pelaporan QR Code Anonim** (`/lapor?zona=...`) & **Poster QR Zona** (`/qr-poster`)
  - **Meja Piket Keamanan & Pelacakan SLA 5 Menit** (`/satpam`)
  - **Patroli Kebersihan & Konseling PKRS** (`/patroli`)
  - **Analitik Titik Rawan & Audit Zero-PII** (`/dashboard`)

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
