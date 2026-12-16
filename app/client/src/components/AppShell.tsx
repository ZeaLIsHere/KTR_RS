import type { ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  Activity,
  BarChart3,
  LogOut,
  QrCode,
  ShieldAlert,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useIncidents } from "../context/IncidentsContext";
import type { StaffRole } from "../types";

interface NavItemConfig {
  to: string;
  label: string;
  icon: typeof Activity;
  badgeType?: "active" | "escalated";
  roles: StaffRole[];
}

const NAV_ITEMS: NavItemConfig[] = [
  { to: "/", label: "Peta 3D & Laporan", icon: Activity, badgeType: "active", roles: ["ADMIN", "TIM_KTR"] },
  { to: "/satpam", label: "Tugas Satpam", icon: ShieldAlert, badgeType: "escalated", roles: ["ADMIN", "KEAMANAN"] },
  { to: "/analitik", label: "Analitik & Audit", icon: BarChart3, roles: ["ADMIN"] },
  { to: "/qr-poster", label: "Poster QR Zona", icon: QrCode, roles: ["ADMIN"] },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { activeIncidents, escalatedIncidents } = useIncidents();
  const navigate = useNavigate();

  const role: StaffRole = user?.role ?? "TIM_KTR";
  const visibleNavItems = NAV_ITEMS.filter((item) => item.roles.includes(role));

  const activeCount = activeIncidents.length;
  const escalatedCount = escalatedIncidents.length;
  const hasCriticalAlert = activeIncidents.some((i) => i.status_3d === "baru" || i.status === "OPEN");

  async function handleLogout() {
    await logout();
    navigate("/", { replace: true });
  }

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Navigasi petugas">
        <div className="brand">
          <div className="brand-title">Portal Petugas KTR</div>
        </div>

        <nav className="nav-group" aria-label="Menu modul petugas">
          <div className="nav-group-label" style={{ paddingTop: 4 }}>
            Menu {role === "ADMIN" ? "Admin" : role === "TIM_KTR" ? "Tim KTR" : "Satpam"}
          </div>
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const badgeCount =
              item.badgeType === "active"
                ? activeCount
                : item.badgeType === "escalated"
                  ? escalatedCount
                  : 0;
            const isCriticalBadge =
              item.badgeType === "escalated" ? escalatedCount > 0 : hasCriticalAlert;

            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
              >
                <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
                <span style={{ flex: 1 }}>{item.label}</span>
                {badgeCount > 0 && (
                  <span
                    className={`nav-count-badge ${isCriticalBadge ? "is-critical" : "is-warn"}`}
                    aria-label={`${badgeCount} laporan aktif`}
                  >
                    {badgeCount}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {role === "ADMIN" && (
          <div className="nav-group">
            <div className="nav-group-label">Kanal QR Pengunjung</div>
            <NavLink to="/lapor?zona=POLI_ANAK_L1" className="nav-link">
              <QrCode size={16} strokeWidth={1.5} aria-hidden="true" />
              <span>Simulasi Scan QR</span>
            </NavLink>
          </div>
        )}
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
          {visibleNavItems.map((item) => {
            const badgeCount =
              item.badgeType === "active"
                ? activeCount
                : item.badgeType === "escalated"
                  ? escalatedCount
                  : 0;
            const isCriticalBadge =
              item.badgeType === "escalated" ? escalatedCount > 0 : hasCriticalAlert;

            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
                style={{ whiteSpace: "nowrap" }}
              >
                <span>{item.label}</span>
                {badgeCount > 0 && (
                  <span
                    className={`nav-count-badge ${isCriticalBadge ? "is-critical" : "is-warn"}`}
                    aria-label={`${badgeCount} laporan aktif`}
                  >
                    {badgeCount}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <main className="content-wrap">{children}</main>
      </div>
    </div>
  );
}
