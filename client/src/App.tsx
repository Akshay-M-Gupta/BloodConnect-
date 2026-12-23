import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { ArrowUp } from "lucide-react";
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
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 text-sm font-medium text-muted-foreground">
      Loading BloodConnect...
    </div>
  );
}

export function App() {
  const [scrollPct, setScrollPct] = useState(0);
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      setScrollPct(max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0);
      setShowTop(window.scrollY > 320);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <BrowserRouter>
      <AppProvider>
        <div className="fixed top-0 left-0 right-0 z-[60] h-[3px] bg-transparent pointer-events-none">
          <div
            className="h-full bg-gradient-to-r from-indigo-500 via-sky-400 to-emerald-400 transition-[width] duration-100"
            style={{ width: `${scrollPct}%` }}
          />
        </div>

        <div className="min-h-screen flex flex-col bg-background text-foreground">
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
          <footer className="border-t border-border/70 bg-surface-muted/30 py-8 text-xs text-muted-foreground">
            <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex items-start sm:items-center gap-3 max-w-2xl">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 font-mono text-xs font-bold text-white">
                  BC.
                </span>
                <p className="leading-relaxed">
                  <strong className="text-foreground">Medical &amp; Privacy Notice:</strong>{" "}
                  BloodConnect facilitates emergency donor matching and blood bank visibility. Clinical eligibility, blood grouping, and cross-matching remain with licensed professionals.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 font-medium shrink-0">
                <Link to="/" className="hover:text-foreground">
                  Overview
                </Link>
                <Link to="/portal" className="hover:text-foreground">
                  Portal
                </Link>
                <Link to="/inventory" className="hover:text-foreground">
                  Blood Banks
                </Link>
                <Link to="/simulation" className="hover:text-foreground">
                  Simulation
                </Link>
                <span className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400">
                  EN · हिं · ગુ
                </span>
              </div>
            </div>
          </footer>
        </div>

        {showTop && (
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            aria-label="Back to top"
            className="fixed bottom-5 right-5 z-50 inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface/95 text-foreground shadow-md backdrop-blur-sm hover:border-indigo-500/40"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        )}
      </AppProvider>
    </BrowserRouter>
  );
}

export default App;
