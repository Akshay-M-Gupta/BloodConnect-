import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AppProvider } from "@/components/AppProvider";
import { Navbar } from "@/components/Navbar";

const HomePage = lazy(() =>
  import("@/pages/HomePage").then((m) => ({ default: m.HomePage }))
);
const LoginPage = lazy(() =>
  import("@/pages/LoginPage").then((m) => ({ default: m.LoginPage }))
);
const InventoryPage = lazy(() =>
  import("@/pages/InventoryPage").then((m) => ({ default: m.InventoryPage }))
);
const SimulationPage = lazy(() =>
  import("@/pages/SimulationPage").then((m) => ({ default: m.SimulationPage }))
);
const PortalPage = lazy(() =>
  import("@/pages/PortalPage").then((m) => ({ default: m.PortalPage }))
);

function PageLoader() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 text-sm font-medium text-slate-500">
      Loading BloodConnect...
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
          <Navbar />
          <main className="flex-1">
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/inventory" element={<InventoryPage />} />
                <Route path="/simulation" element={<SimulationPage />} />
                <Route path="/portal" element={<PortalPage />} />
              </Routes>
            </Suspense>
          </main>
          <footer className="border-t border-slate-200 bg-white py-6 text-xs text-slate-500">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <p className="max-w-3xl leading-relaxed">
                <strong className="text-slate-700">Medical & Privacy Notice:</strong>{" "}
                BloodConnect facilitates emergency donor matching and blood bank visibility. Actual medical eligibility, blood grouping, and cross-matching remain the responsibility of qualified healthcare professionals and licensed blood banks. Location sharing is strictly permission-based with zero background tracking.
              </p>
              <p className="shrink-0 font-semibold text-slate-600">
                BloodConnect MERN • EN / हिं / ગુ
              </p>
            </div>
          </footer>
        </div>
      </AppProvider>
    </BrowserRouter>
  );
}

export default App;
