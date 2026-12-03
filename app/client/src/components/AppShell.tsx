import { useState, type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import {
  Activity,
  BarChart3,
  CalendarCheck,
  ClipboardCheck,
  QrCode,
  ShieldAlert,
  Lock,
  Unlock,
} from "lucide-react";
import { useIncidents, type StaffUnit } from "../context/IncidentsContext";

const UNIT_LABELS: Record<StaffUnit, { title: string; shift: string }> = {
  KEAMANAN: { title: "Regu Piket Keamanan", shift: "Pos Utama" },
  PKRS_KEBERSIHAN: { title: "Unit PKRS & Kebersihan", shift: "Poli KIA & Anak" },
  TIM_KTR: { title: "Tim KTR & Manajemen IT", shift: "Evaluasi" },
  SIMRS: { title: "Loket Pendaftaran SIMRS", shift: "Antrean Daring" },
};

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: Activity, showBadge: true },
  { to: "/satpam", label: "Piket keamanan & SLA", icon: ShieldAlert, showBadge: true },
  { to: "/patroli", label: "Patroli & konseling PKRS", icon: ClipboardCheck, showBadge: false },
  { to: "/dashboard", label: "Analitik & audit KTR", icon: BarChart3, showBadge: false },
  { to: "/antrean", label: "Pengingat SIMRS", icon: CalendarCheck, showBadge: false },
  { to: "/qr-poster", label: "Poster QR zona", icon: QrCode, showBadge: false },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { unit, setUnit, activeIncidents } = useIncidents();
  const [locked, setLocked] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState("");

  const activeCount = activeIncidents.length;
  const hasCriticalAlert = activeIncidents.some((i) => i.status_3d === "baru" || i.status === "OPEN");

  function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    if (pinInput.trim() === "2414") {
      setLocked(false);
      setPinInput("");
      setPinError("");
      return;
    }
    setPinError("PIN unit tidak sesuai. Gunakan kode akses petugas 2414");
  }

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Navigasi utama">
        <div className="brand">
          <div className="brand-title">KTR Rumah Sakit</div>
        </div>

        <nav className="nav-group" aria-label="Menu modul">
          <div className="nav-group-label" style={{ paddingTop: 4 }}>
            Modul aplikasi
          </div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
              >
                <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
                <span style={{ flex: 1 }}>{item.label}</span>
                {item.showBadge && activeCount > 0 && (
                  <span
                    className={`nav-count-badge ${hasCriticalAlert ? "is-critical" : "is-warn"}`}
                    aria-label={`${activeCount} laporan aktif`}
                  >
                    {activeCount}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="nav-group">
          <div className="nav-group-label">Akses pengunjung</div>
          <NavLink to="/lapor?zona=POLI_ANAK_L1" className="nav-link">
            <QrCode size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>Halaman scan QR</span>
          </NavLink>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar" style={{ justifyContent: "flex-end" }}>
          <div className="topbar-meta">
            <label htmlFor="unit-switcher" style={{ fontSize: 12.5, color: "var(--ink-secondary)", fontWeight: 500, whiteSpace: "nowrap" }}>
              Unit aktif:
            </label>
            <select
              id="unit-switcher"
              className="select"
              style={{ width: "auto", minHeight: 36, padding: "4px 10px", fontSize: 13 }}
              value={unit}
              onChange={(e) => setUnit(e.target.value as StaffUnit)}
            >
              {Object.entries(UNIT_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.title} · {v.shift}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ minHeight: 36, padding: "4px 12px", fontSize: 13, whiteSpace: "nowrap" }}
              onClick={() => setLocked(true)}
            >
              <Lock size={16} strokeWidth={1.5} aria-hidden="true" />
              Kunci terminal
            </button>
          </div>
        </header>

        <nav className="mobile-nav-bar" aria-label="Navigasi seluler">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
              style={{ whiteSpace: "nowrap" }}
            >
              <span>{item.label}</span>
              {item.showBadge && activeCount > 0 && (
                <span
                  className={`nav-count-badge ${hasCriticalAlert ? "is-critical" : "is-warn"}`}
                  aria-label={`${activeCount} laporan aktif`}
                >
                  {activeCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <main className="content-wrap">
          {locked ? (
            <div className="card" style={{ maxWidth: 420, margin: "40px auto" }}>
              <h2 className="card-title">
                <Lock size={16} strokeWidth={1.5} aria-hidden="true" />
                Terminal petugas terkunci
              </h2>
              <p style={{ marginTop: 0, fontSize: 13.5, color: "var(--ink-secondary)" }}>
                Masukkan PIN petugas ({UNIT_LABELS[unit].title}) untuk melanjutkan operasional shift.
              </p>
              <form className="form-stack" onSubmit={handleUnlock}>
                <div className="field">
                  <label htmlFor="staff-pin">PIN akses petugas (4 digit)</label>
                  <input
                    id="staff-pin"
                    type="password"
                    inputMode="numeric"
                    pattern="\d{4}"
                    maxLength={4}
                    className="input"
                    value={pinInput}
                    onChange={(e) => {
                      setPinInput(e.target.value);
                      setPinError("");
                    }}
                    required
                  />
                  <span className="field-hint">Kode akses internal shift: 2414</span>
                </div>
                {pinError && (
                  <div className="alert-box alert-danger" role="alert">
                    {pinError}
                  </div>
                )}
                <button type="submit" className="btn btn-primary">
                  <Unlock size={16} strokeWidth={1.5} aria-hidden="true" />
                  Buka terminal
                </button>
              </form>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
