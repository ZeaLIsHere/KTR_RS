import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { IncidentsProvider } from "./context/IncidentsContext";
import { DashboardPage } from "./pages/DashboardPage";
import { LaporPage } from "./pages/LaporPage";
import { OverviewPage } from "./pages/OverviewPage";
import { PetugasLoginPage } from "./pages/PetugasLoginPage";
import { PublicHomePage } from "./pages/PublicHomePage";
import { QrPosterPage } from "./pages/QrPosterPage";
import { SatpamPage } from "./pages/SatpamPage";

function ProtectedPetugasPortal() {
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
    return <Navigate to="/petugas/login" replace />;
  }

  return (
    <IncidentsProvider>
      <AppShell>
        <Routes>
          <Route index element={<OverviewPage />} />
          <Route path="satpam" element={<SatpamPage />} />
          <Route path="analitik" element={<DashboardPage />} />
          <Route path="qr-poster" element={<QrPosterPage />} />
          <Route path="*" element={<Navigate to="/petugas" replace />} />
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
          <Route path="/" element={<PublicHomePage />} />
          <Route path="/lapor" element={<LaporPage />} />
          <Route path="/petugas/login" element={<PetugasLoginPage />} />
          <Route path="/petugas/*" element={<ProtectedPetugasPortal />} />
          <Route path="/satpam" element={<Navigate to="/petugas/satpam" replace />} />
          <Route path="/dashboard" element={<Navigate to="/petugas/analitik" replace />} />
          <Route path="/qr-poster" element={<Navigate to="/petugas/qr-poster" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
