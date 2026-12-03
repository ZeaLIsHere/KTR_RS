import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import QRCode from "qrcode";
import { ExternalLink, Printer } from "lucide-react";
import { api } from "../api";
import type { Zone } from "../types";

interface ZonePoster extends Zone {
  qrDataUrl: string;
  targetUrl: string;
}

export function QrPosterPage() {
  const [posters, setPosters] = useState<ZonePoster[]>([]);
  const [origin, setOrigin] = useState(() => window.location.origin);

  useEffect(() => {
    let active = true;
    api.getZones().then(async ({ zones }) => {
      const generated = await Promise.all(
        zones.map(async (z) => {
          const pathUrl = `/lapor?zona=${encodeURIComponent(z.kode)}`;
          const fullUrl = `${origin.replace(/\/+$/, "")}${pathUrl}`;
          const qrDataUrl = await QRCode.toDataURL(fullUrl, {
            width: 220,
            margin: 1,
            color: { dark: "#0f172a", light: "#ffffff" },
          });
          return { ...z, qrDataUrl, targetUrl: pathUrl };
        })
      );
      if (active) setPosters(generated);
    });
    return () => {
      active = false;
    };
  }, [origin]);

  return (
    <div>
      <div className="page-header no-print">
        <h1 className="page-title">Poster QR Zona</h1>
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>
            <Printer size={16} strokeWidth={1.5} aria-hidden="true" />
            Cetak semua poster
          </button>
        </div>
      </div>

      <div className="card no-print" style={{ marginBottom: 20 }}>
        <div className="field" style={{ maxWidth: 480 }}>
          <label htmlFor="qr-origin">Alamat host QR Code (sesuaikan dengan IP lokal bila dipindai dari ponsel)</label>
          <input
            id="qr-origin"
            type="url"
            className="input mono"
            value={origin}
            onChange={(e) => setOrigin(e.target.value)}
          />
          <span className="field-hint">
            Contoh akses jaringan lokal rumah sakit/Wi-Fi: http://192.168.1.10:3001
          </span>
        </div>
      </div>

      <div className="grid-3">
        {posters.map((p) => (
          <article
            key={p.kode}
            className="card"
            style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 12 }}
          >
            <div style={{ fontWeight: 600, fontSize: 16 }}>{p.nama}</div>
            <div style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>
              {p.lantai} · {p.kategori}
            </div>

            {p.qrDataUrl && (
              <img
                src={p.qrDataUrl}
                alt={`QR Code pelaporan KTR untuk ${p.nama}`}
                width={176}
                height={176}
                style={{ border: "1px solid var(--border)", borderRadius: 8, padding: 8, background: "#fff" }}
              />
            )}

            <p style={{ margin: 0, fontSize: 12.5, color: "var(--ink-secondary)" }}>
              Pindai untuk melaporkan pelanggaran rokok atau vape demi keselamatan ibu hamil dan anak.
            </p>

            <Link to={p.targetUrl} className="btn btn-secondary no-print" style={{ width: "100%", marginTop: "auto" }}>
              Buka tautan form
              <ExternalLink size={16} strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}
