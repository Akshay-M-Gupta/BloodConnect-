import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  Droplets,
  HeartHandshake,
  ShieldCheck,
  User,
  UserCheck,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { ALL_BLOOD_GROUPS, formatBloodGroup } from "@/lib/compatibility";

const DEMO_ACCOUNTS = [
  {
    email: "patient@bloodconnect.org",
    role: "Patient / Requester",
    name: "Aarav Mehta",
    desc: "Submit emergency requests, track live donor ETAs, check blood bank fallback.",
    icon: User,
    badge: "bg-sky-100 text-sky-800",
  },
  {
    email: "donor@bloodconnect.org",
    role: "Blood Donor (O+ Nearby)",
    name: "Rohan Desai",
    desc: "Manage location consent, availability hours, respond to SVP urgent alert.",
    icon: HeartHandshake,
    badge: "bg-emerald-100 text-emerald-800",
  },
  {
    email: "svp@bloodconnect.org",
    role: "Hospital Coordinator",
    name: "SVP Hospital Ellisbridge",
    desc: "Verify medical documents, trigger progressive radius expansion & track arrivals.",
    icon: Building2,
    badge: "bg-amber-100 text-amber-800",
  },
  {
    email: "prathama@bloodconnect.org",
    role: "Blood Bank Officer",
    name: "Prathama Blood Centre",
    desc: "Update live blood component inventory & handle escalated requests.",
    icon: Droplets,
    badge: "bg-rose-100 text-rose-800",
  },
  {
    email: "admin@bloodconnect.org",
    role: "System Administrator",
    name: "Dr. Kavita Shah",
    desc: "Approve hospitals, review fraud/duplicate reports, inspect analytics & audit logs.",
    icon: ShieldCheck,
    badge: "bg-purple-100 text-purple-800",
  },
];

export function LoginPage() {
  const { refreshSession } = useApp();
  const navigate = useNavigate();
  const [tab, setTab] = useState<"login" | "register">("login");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPhone, setRegPhone] = useState("+91");
  const [regPassword, setRegPassword] = useState("");
  const [regRole, setRegRole] = useState<"PATIENT" | "DONOR" | "HOSPITAL" | "BLOOD_BANK">(
    "DONOR"
  );
  const [regBloodGroup, setRegBloodGroup] = useState("O_POS");
  const [regArea, setRegArea] = useState("Navrangpura");
  const [regLocationConsent, setRegLocationConsent] = useState(true);
  const [regFacilityName, setRegFacilityName] = useState("");

  const handleDemoLogin = async (demoEmail: string) => {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "demo", email: demoEmail }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Demo sign-in failed");
      await refreshSession();
      navigate("/portal");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "login", email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Login failed");
      await refreshSession();
      navigate("/portal");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "register",
          name: regName,
          email: regEmail,
          phone: regPhone,
          password: regPassword,
          role: regRole,
          bloodGroup: regBloodGroup,
          area: regArea,
          locationPermissionGranted: regLocationConsent,
          latitude: regLocationConsent ? 23.0285 : null,
          longitude: regLocationConsent ? 72.5645 : null,
          facilityName: regFacilityName,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Registration failed");
      await refreshSession();
      navigate("/portal");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
      <div className="lg:col-span-6 space-y-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-700">
            <UserCheck className="h-3.5 w-3.5" />
            Role-Based Access Evaluation
          </span>
          <h1 className="mt-2 text-2xl font-extrabold text-slate-900">
            Quick Demo Role Switcher
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Test every BloodConnect interface instantly—or use the standard sign-in / registration form on the right.
          </p>
        </div>

        <div className="space-y-3">
          {DEMO_ACCOUNTS.map((acc) => {
            const Icon = acc.icon;
            return (
              <button
                key={acc.email}
                type="button"
                disabled={busy}
                onClick={() => void handleDemoLogin(acc.email)}
                className="w-full text-left rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs hover:border-red-300 hover:bg-red-50/30 transition flex items-start gap-3.5"
              >
                <div className="mt-0.5 rounded-xl bg-slate-100 p-2.5 text-slate-700">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">{acc.name}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${acc.badge}`}>
                      {acc.role}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{acc.desc}</p>
                  <p className="mt-1 font-mono text-[11px] text-slate-400">{acc.email}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="lg:col-span-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-5 flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setTab("login");
                setError(null);
              }}
              className={`flex-1 rounded-lg py-2 text-sm font-bold transition ${
                tab === "login" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("register");
                setError(null);
              }}
              className={`flex-1 rounded-lg py-2 text-sm font-bold transition ${
                tab === "register" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          {tab === "login" ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="donor@bloodconnect.org"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="BloodConnect@2026"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  Seeded demo password: <span className="font-mono">BloodConnect@2026</span>
                </p>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-red-600 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {busy ? "Signing in..." : "Sign In"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Account Role
                  </label>
                  <select
                    value={regRole}
                    onChange={(e) =>
                      setRegRole(
                        e.target.value as "PATIENT" | "DONOR" | "HOSPITAL" | "BLOOD_BANK"
                      )
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="DONOR">Blood Donor</option>
                    <option value="PATIENT">Patient / Requester</option>
                    <option value="HOSPITAL">Hospital</option>
                    <option value="BLOOD_BANK">Blood Bank</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {regRole === "DONOR" && (
                <div className="rounded-xl bg-slate-50 p-3 space-y-2.5 border border-slate-200">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">
                        Blood Group
                      </label>
                      <select
                        value={regBloodGroup}
                        onChange={(e) => setRegBloodGroup(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                      >
                        {ALL_BLOOD_GROUPS.map((bg) => (
                          <option key={bg} value={bg}>
                            {formatBloodGroup(bg)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">
                        Area / Locality
                      </label>
                      <input
                        type="text"
                        value={regArea}
                        onChange={(e) => setRegArea(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                      />
                    </div>
                  </div>
                  <label className="flex items-start gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={regLocationConsent}
                      onChange={(e) => setRegLocationConsent(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>
                      Grant permission-based emergency location matching (no background tracking; you can revoke anytime).
                    </span>
                  </label>
                </div>
              )}

              {(regRole === "HOSPITAL" || regRole === "BLOOD_BANK") && (
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Official Facility Name
                  </label>
                  <input
                    type="text"
                    required
                    value={regFacilityName}
                    onChange={(e) => setRegFacilityName(e.target.value)}
                    placeholder="e.g., Apollo City Trauma Center"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  Password (min 6 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {busy ? "Creating Account..." : "Register Account"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
