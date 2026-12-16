import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { IncidentsProvider } from "./context/IncidentsContext";
import { DashboardPage } from "./pages/DashboardPage";
import { LaporPage } from "./pages/LaporPage";
import { OverviewPage } from "./pages/OverviewPage";
import { PetugasLoginPage } from "./pages/PetugasLoginPage";
import { QrPosterPage } from "./pages/QrPosterPage";
import { SatpamPage } from "./pages/SatpamPage";

function ProtectedRootPortal() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="qr-mobile-shell">
        <div className="qr-mobile-card" style={{ textAlign: "center", color: "var(--ink-secondary)" }}>
          Memeriksa sesi petugas...
        </div>
      </div>
    );
  }

  if (!user) {
    return <PetugasLoginPage />;
  }

  const defaultHome = user.role === "KEAMANAN" ? "/satpam" : "/";

  return (
    <IncidentsProvider>
      <AppShell>
        <Routes>
          <Route
            index
            element={user.role === "KEAMANAN" ? <Navigate to="/satpam" replace /> : <OverviewPage />}
          />
          <Route
            path="satpam"
            element={user.role === "KEAMANAN" ? <SatpamPage /> : <Navigate to="/" replace />}
          />
          <Route
            path="analitik"
            element={user.role === "ADMIN" ? <DashboardPage /> : <Navigate to={defaultHome} replace />}
          />
          <Route
            path="qr-poster"
            element={user.role === "ADMIN" ? <QrPosterPage /> : <Navigate to={defaultHome} replace />}
          />
          <Route path="*" element={<Navigate to={defaultHome} replace />} />
        </Routes>
      </AppShell>
    </IncidentsProvider>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/lapor" element={<LaporPage />} />
          <Route path="/login" element={<Navigate to="/" replace />} />
          <Route path="/petugas/login" element={<Navigate to="/" replace />} />
          <Route path="/petugas" element={<Navigate to="/" replace />} />
          <Route path="/petugas/satpam" element={<Navigate to="/satpam" replace />} />
          <Route path="/petugas/analitik" element={<Navigate to="/analitik" replace />} />
          <Route path="/petugas/qr-poster" element={<Navigate to="/qr-poster" replace />} />
          <Route path="/dashboard" element={<Navigate to="/analitik" replace />} />
          <Route path="/*" element={<ProtectedRootPortal />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
