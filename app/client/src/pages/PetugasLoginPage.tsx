import { useState } from "react";
import { ArrowLeft, LockKeyhole } from "lucide-react";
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
    return <Navigate to="/petugas" replace />;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError("");
    setSubmitting(true);

    try {
      await login(username, password);
      navigate("/petugas", { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal masuk ke portal petugas.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="qr-mobile-shell">
      <div className="qr-mobile-card">
        <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", marginBottom: 12 }}>
          <Link
            to="/"
            style={{
              fontSize: 12.5,
              color: "var(--ink-secondary)",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              textDecoration: "none",
            }}
          >
            <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
            Web utama publik
          </Link>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
          <LockKeyhole size={20} strokeWidth={1.6} color="var(--accent)" aria-hidden="true" />
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 600 }}>Login Portal Petugas</h1>
        </div>
        <p style={{ margin: "0 0 18px", fontSize: 13.5, color: "var(--ink-secondary)" }}>
          Masuk menggunakan akun unit untuk mengakses Denah 3D, piket keamanan SLA, dan audit KTR.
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
              placeholder="Contoh: satpam"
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
              placeholder="Masukkan password akun unit"
              required
            />
          </div>

          {error && (
            <div className="alert-box alert-danger" role="alert" aria-live="assertive">
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
            {submitting ? "Memverifikasi Akun..." : "Masuk ke Portal Petugas"}
          </button>
        </form>

        <div
          style={{
            marginTop: 16,
            paddingTop: 12,
            borderTop: "1px solid var(--border)",
            fontSize: 12,
            color: "var(--ink-muted)",
            lineHeight: 1.5,
          }}
        >
          Akun unit operasional: <span className="mono">satpam</span> (Keamanan),{" "}
          <span className="mono">stafpoli</span> (Staf Poli),{" "}
          <span className="mono">timktr</span> (Tim KTR). Password default:{" "}
          <span className="mono">ktr2026</span>
        </div>
      </div>
    </div>
  );
}
