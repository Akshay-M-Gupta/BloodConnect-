import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  Bell,
  FlaskConical,
  Globe,
  Hospital,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
  UserCheck,
} from "lucide-react";
import { useApp } from "./AppProvider";
import { LANGUAGE_LABELS, LanguageCode } from "@/lib/i18n";

export function Navbar() {
  const { user, notifications, language, setLanguage, theme, toggleTheme, dict, logout } =
    useApp();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [bellOpen, setBellOpen] = useState(false);

  useEffect(() => {
    setBellOpen(false);
  }, [pathname]);

  const navItems = [
    { href: "/", label: dict.navHome, icon: Activity },
    { href: "/portal", label: dict.navPortal, icon: UserCheck },
    { href: "/inventory", label: dict.navInventory, icon: Hospital },
    { href: "/simulation", label: dict.navSimulation, icon: FlaskConical },
  ];

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-50 border-b border-border/80 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link to="/" className="group flex items-center gap-2.5 shrink-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 font-mono text-sm font-bold text-white shadow-sm shadow-indigo-500/25 group-hover:scale-105 transition">
            BC.
          </div>
          <div className="leading-tight">
            <span className="font-display block text-base font-bold tracking-tight text-foreground">
              {dict.appName}
            </span>
            <span className="hidden 2xl:block text-[11px] font-medium text-muted-foreground">
              {dict.tagline}
            </span>
          </div>
        </Link>

        <nav className="hidden lg:flex items-center gap-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                to={item.href}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
                  active
                    ? "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-semibold"
                    : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-border bg-surface-muted/70 p-0.5">
            <Globe className="ml-1.5 h-3.5 w-3.5 text-muted-foreground hidden sm:block" />
            {(["en", "hi", "gu"] as LanguageCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => void setLanguage(code)}
                title={LANGUAGE_LABELS[code]}
                className={`rounded-md px-2 py-1 text-xs font-semibold transition ${
                  language === code
                    ? "bg-surface text-indigo-600 dark:text-indigo-400 shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {code === "en" ? "EN" : code === "hi" ? "हिं" : "ગુ"}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
            title={theme === "light" ? "Dark mode" : "Light mode"}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground hover:border-indigo-500/40 hover:text-foreground"
          >
            {theme === "light" ? (
              <Moon className="h-4 w-4" />
            ) : (
              <Sun className="h-4 w-4 text-amber-400" />
            )}
          </button>

          {user && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setBellOpen((o) => !o)}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground hover:border-indigo-500/40 hover:text-foreground"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {notifications.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-bold text-white">
                    {notifications.length > 9 ? "9+" : notifications.length}
                  </span>
                )}
              </button>
              {bellOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-border bg-surface p-3 shadow-xl z-50">
                  <div className="mb-2 flex items-center justify-between border-b border-border pb-2">
                    <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      Recent Alerts ({notifications.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setBellOpen(false)}
                      className="text-xs font-medium text-muted-foreground hover:text-foreground"
                    >
                      Close
                    </button>
                  </div>
                  <div className="max-h-64 space-y-2 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="py-3 text-center text-xs text-muted-foreground">
                        No notifications yet.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`rounded-xl border p-2.5 text-xs ${
                            n.channel === "ESCALATION"
                              ? "border-rose-500/30 bg-rose-500/10"
                              : "border-border bg-surface-muted/50"
                          }`}
                        >
                          <p className="font-semibold text-foreground">{n.title}</p>
                          <p className="mt-0.5 text-muted-foreground">{n.body}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {user ? (
            <div className="flex items-center gap-2">
              <Link
                to="/portal"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold text-foreground hover:border-indigo-500/40"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                <span className="max-w-[72px] 2xl:max-w-[110px] truncate">{user.name}</span>
                <span className="rounded bg-indigo-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
                  {user.role}
                </span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex h-9 shrink-0 whitespace-nowrap items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-xs font-semibold text-foreground hover:border-indigo-500/40 hover:bg-surface-muted"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{dict.navLogout}</span>
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="inline-flex h-9 shrink-0 whitespace-nowrap items-center rounded-lg bg-indigo-600 px-3.5 text-xs font-semibold text-white shadow-sm shadow-indigo-500/25 hover:bg-indigo-500"
            >
              {dict.navLogin}
            </Link>
          )}
        </div>
      </div>

      <div className="flex lg:hidden border-t border-border/70 px-3 py-1.5 gap-1 overflow-x-auto">
        {navItems.map((item) => {
          const active =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              to={item.href}
              className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                active
                  ? "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400"
                  : "text-muted-foreground"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </header>
  );
}
