import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { IncidentsProvider } from "./context/IncidentsContext";
import { AntreanPage } from "./pages/AntreanPage";
import { DashboardPage } from "./pages/DashboardPage";
import { LaporPage } from "./pages/LaporPage";
import { OverviewPage } from "./pages/OverviewPage";
import { PatroliPage } from "./pages/PatroliPage";
import { QrPosterPage } from "./pages/QrPosterPage";
import { SatpamPage } from "./pages/SatpamPage";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/lapor" element={<LaporPage />} />
        <Route
          path="*"
          element={
            <IncidentsProvider>
              <AppShell>
                <Routes>
                  <Route path="/" element={<OverviewPage />} />
                  <Route path="/satpam" element={<SatpamPage />} />
                  <Route path="/patroli" element={<PatroliPage />} />
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/antrean" element={<AntreanPage />} />
                  <Route path="/qr-poster" element={<QrPosterPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </AppShell>
            </IncidentsProvider>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
