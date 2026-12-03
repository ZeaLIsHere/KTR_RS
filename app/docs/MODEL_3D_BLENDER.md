# Panduan Model 3D Rumah Sakit (Blender & GLB)

Model 3D denah rumah sakit dimuat oleh dashboard dari:
- File GLB: `client/public/models/rs-ktr.glb`
- Decoder Draco lokal (offline LAN rumah sakit): `client/public/draco/gltf/`
- Decoder Meshopt: aktif otomatis via `@react-three/drei` (`useGLTF`).

## 1. Aturan Penamaan Mesh Zona (Wajib)

Dashboard mencocokkan mesh di file `.glb` **secara dinamis lewat nama objek**, tanpa hardcode koordinat. Setiap zona wajib memakai format:

`zone_<zone_id>`

Daftar zona yang terdaftar di database SQLite saat ini (`server/db.js`):

| Kode QR (`?zona=...`) | Nama Mesh GLB (`zone_<zone_id>`) | Lokasi | Lantai |
|---|---|---|---|
| `POLI_KIA_L1` | `zone_poli-kia-lt1` | Poli Kebidanan & KIA | Lantai 1 |
| `POLI_ANAK_L1` | `zone_poli-anak-lt1` | Poli Anak & Imunisasi | Lantai 1 |
| `IGD_ANAK_L1` | `zone_igd-anak-lt1` | IGD Anak & Triase | Lantai 1 |
| `LOBI_KELUARGA_L1` | `zone_lobby-lt1` | Lobi & Ruang Tunggu Keluarga | Lantai 1 |
| `TOILET_TANGGA_L1` | `zone_toilet-tangga-lt1` | Toilet & Tangga Darurat Timur | Lantai 1 |
| `PERINATOLOGI_L2` | `zone_perinatologi-lt2` | Rawat Anak & Perinatologi | Lantai 2 |

Jika ada zona database tanpa mesh GLB (atau ada mesh `zone_*` yang belum terdaftar di DB), aplikasi akan mengeluarkan peringatan di `console.warn` browser dan banner peringatan di halaman Dashboard.

## 2. Pengelompokan Lantai (`floor_1`, `floor_2`)

Agar pemilih lantai (**Semua lantai / Lantai 1 / Lantai 2**) dapat menyembunyikan lantai lain tanpa menutupi zona di bawahnya:
- Masukkan pelat lantai, dinding, koridor, dan mesh `zone_*` lantai 1 ke dalam Empty / Collection bernama **`floor_1`**.
- Masukkan struktur dan mesh `zone_*` lantai 2 ke dalam Empty / Collection bernama **`floor_2`**.
- Elemen arsitektural non-interaktif (dinding, tangga, kolom, kanopi) beri awalan `struct_` agar tidak dianggap sebagai zona laporan.

## 3. Ekspor GLB + Kompresi Draco dari Blender

1. Pastikan seluruh transformasi objek sudah di-apply (`Ctrl+A` -> *All Transforms*), satuan adegan dalam **Meter** (`1 unit = 1m`), dan gedung berpusat di sekitar origin `(0, 0, 0)`.
2. Berikan material *Principled BSDF* dasar pada tiap mesh `zone_*` (material akan di-clone per zona saat runtime agar perubahan warna alert tidak memengaruhi zona lain).
3. Pilih **File -> Export -> glTF 2.0 (.glb/.gltf)**:
   - **Format**: `glTF Binary (.glb)`
   - **Include**: aktifkan *Visible Objects* (atau *Selected Objects*)
   - **Transform**: aktifkan `+Y Up`
   - **Data -> Compression**: centang **Compress** (Draco mesh compression; level kompresi `6`, quantization position `14`)
4. Simpan hasilnya ke `e:\EtPof_TugasAkhir\app\client\public\models\rs-ktr.glb` (menggantikan file bawaan).
5. Jalankan `npm run build` di folder `app/` atau muat ulang halaman Dashboard untuk memverifikasi status pemetaan `6/6 zona terpetakan`.
