import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  Bell,
  Droplets,
  FlaskConical,
  Globe,
  Hospital,
  LogOut,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { useApp } from "./AppProvider";
import { LANGUAGE_LABELS, LanguageCode } from "@/lib/i18n";

export function Navbar() {
  const { user, notifications, language, setLanguage, dict, logout } = useApp();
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
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-600 text-white shadow-sm">
            <Droplets className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="block text-base font-extrabold tracking-tight text-slate-900">
              {dict.appName}
            </span>
            <span className="hidden 2xl:block text-[11px] font-medium text-slate-500">
              {dict.tagline}
            </span>
          </div>
        </Link>

        <nav className="hidden lg:flex items-center gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                to={item.href}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active
                    ? "bg-red-50 text-red-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <Globe className="ml-1.5 h-3.5 w-3.5 text-slate-400" />
            {(["en", "hi", "gu"] as LanguageCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => void setLanguage(code)}
                title={LANGUAGE_LABELS[code]}
                className={`rounded-md px-2 py-1 text-xs font-semibold transition ${
                  language === code
                    ? "bg-white text-red-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {code === "en" ? "EN" : code === "hi" ? "हिं" : "ગુ"}
              </button>
            ))}
          </div>

          {user && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setBellOpen((o) => !o)}
                className="relative rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {notifications.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white">
                    {notifications.length > 9 ? "9+" : notifications.length}
                  </span>
                )}
              </button>
              {bellOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-xl z-50">
                  <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Recent Alerts ({notifications.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setBellOpen(false)}
                      className="text-xs text-slate-500 hover:text-slate-800"
                    >
                      Close
                    </button>
                  </div>
                  <div className="max-h-64 space-y-2 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="py-3 text-center text-xs text-slate-500">
                        No notifications yet.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`rounded-lg p-2 text-xs ${
                            n.channel === "ESCALATION"
                              ? "bg-rose-50 border border-rose-200"
                              : "bg-slate-50 border border-slate-100"
                          }`}
                        >
                          <p className="font-semibold text-slate-900">{n.title}</p>
                          <p className="mt-0.5 text-slate-600">{n.body}</p>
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
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                <span className="max-w-[120px] truncate">{user.name}</span>
                <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px]">
                  {user.role}
                </span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{dict.navLogout}</span>
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="inline-flex shrink-0 whitespace-nowrap items-center rounded-lg bg-red-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-red-700"
            >
              {dict.navLogin}
            </Link>
          )}
        </div>
      </div>

      <div className="flex lg:hidden border-t border-slate-100 px-2 py-1.5 gap-1 overflow-x-auto">
        {navItems.map((item) => {
          const active =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              to={item.href}
              className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold ${
                active ? "bg-red-50 text-red-700" : "text-slate-600"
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
