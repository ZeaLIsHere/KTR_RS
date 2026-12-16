import { useState } from "react";
import { LockKeyhole, QrCode, ShieldCheck } from "lucide-react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function PetugasLoginPage() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!loading && user) {
    return <Navigate to={user.role === "KEAMANAN" ? "/satpam" : "/"} replace />;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError("");
    setSubmitting(true);

    try {
      const loggedIn = await login(username, password);
      navigate(loggedIn.role === "KEAMANAN" ? "/satpam" : "/", { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal masuk ke portal petugas.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="qr-mobile-shell">
      <div className="qr-mobile-card">
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
          <div className="brand-mark" aria-hidden="true">
            <ShieldCheck size={18} strokeWidth={1.75} />
          </div>
          <div>
            <div className="brand-title">KTR Rumah Sakit</div>
            <div className="brand-sub">Kawasan Tanpa Rokok &amp; Vape 100%</div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
          <LockKeyhole size={18} strokeWidth={1.6} color="var(--accent)" aria-hidden="true" />
          <h1 style={{ margin: 0, fontSize: 19, fontWeight: 600 }}>Login Petugas KTR</h1>
        </div>
        <p style={{ margin: "0 0 18px", fontSize: 13.5, color: "var(--ink-secondary)" }}>
          Masuk sebagai Admin, Tim KTR, atau Satpam untuk memantau dan menindaklanjuti laporan pelanggaran.
        </p>

        <form className="form-stack" onSubmit={handleSubmit} aria-label="Formulir Login Petugas">
          <div className="field">
            <label htmlFor="login-username">Username Petugas</label>
            <input
              id="login-username"
              name="username"
              type="text"
              className="input"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="admin / timktr / satpam"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              name="password"
              type="password"
              className="input"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan password akun"
              required
            />
          </div>

          {error && (
            <div className="alert-box alert-danger" role="alert" aria-live="assertive">
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
            {submitting ? "Memverifikasi Akun..." : "Masuk"}
          </button>
        </form>

        <div
          style={{
            marginTop: 16,
            paddingTop: 12,
            borderTop: "1px solid var(--border)",
            fontSize: 12,
            color: "var(--ink-muted)",
            lineHeight: 1.6,
          }}
        >
          <div>
            Akun unit: <span className="mono">admin</span> (Semua akses),{" "}
            <span className="mono">timktr</span> (Peta 3D),{" "}
            <span className="mono">satpam</span> (Tugas eskalasi).
          </div>
          <div>
            Password default: <span className="mono">ktr2026</span>
          </div>
          <div style={{ marginTop: 10 }}>
            <Link
              to="/lapor?zona=POLI_ANAK_L1"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                fontSize: 12.5,
                color: "var(--accent)",
                fontWeight: 500,
                textDecoration: "none",
              }}
            >
              <QrCode size={14} strokeWidth={1.6} aria-hidden="true" />
              Simulasi Form Scan QR Pengunjung
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
