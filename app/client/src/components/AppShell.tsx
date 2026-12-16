import type { ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  Activity,
  BarChart3,
  Globe,
  LogOut,
  QrCode,
  ShieldAlert,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useIncidents } from "../context/IncidentsContext";

const NAV_ITEMS = [
  { to: "/petugas", label: "Dashboard", icon: Activity, showBadge: true },
  { to: "/petugas/satpam", label: "Piket keamanan & SLA", icon: ShieldAlert, showBadge: true },
  { to: "/petugas/analitik", label: "Analitik & audit KTR", icon: BarChart3, showBadge: false },
  { to: "/petugas/qr-poster", label: "Poster QR zona", icon: QrCode, showBadge: false },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { activeIncidents } = useIncidents();
  const navigate = useNavigate();

  const activeCount = activeIncidents.length;
  const hasCriticalAlert = activeIncidents.some((i) => i.status_3d === "baru" || i.status === "OPEN");

  async function handleLogout() {
    await logout();
    navigate("/petugas/login", { replace: true });
  }

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Navigasi petugas">
        <div className="brand">
          <div className="brand-title">Portal Petugas KTR</div>
        </div>

        <nav className="nav-group" aria-label="Menu modul petugas">
          <div className="nav-group-label" style={{ paddingTop: 4 }}>
            Modul petugas
          </div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/petugas"}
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
          <div className="nav-group-label">Web utama &amp; pengunjung</div>
          <NavLink to="/" className="nav-link">
            <Globe size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>Portal publik</span>
          </NavLink>
          <NavLink to="/lapor?zona=POLI_ANAK_L1" className="nav-link">
            <QrCode size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>Halaman scan QR</span>
          </NavLink>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar" style={{ justifyContent: "flex-end" }}>
          <div className="topbar-meta">
            {user && (
              <span style={{ fontSize: 13, color: "var(--ink-secondary)", whiteSpace: "nowrap" }}>
                <strong style={{ color: "var(--ink-primary)", fontWeight: 600 }}>
                  {user.display_name}
                </strong>{" "}
                · {user.unit_label} (<span className="mono">{user.username}</span>)
              </span>
            )}
            <button
              type="button"
              className="btn btn-secondary"
              style={{ minHeight: 36, padding: "4px 12px", fontSize: 13, whiteSpace: "nowrap" }}
              onClick={handleLogout}
            >
              <LogOut size={16} strokeWidth={1.5} aria-hidden="true" />
              Keluar
            </button>
          </div>
        </header>

        <nav className="mobile-nav-bar" aria-label="Navigasi seluler petugas">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/petugas"}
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

        <main className="content-wrap">{children}</main>
      </div>
    </div>
  );
}
