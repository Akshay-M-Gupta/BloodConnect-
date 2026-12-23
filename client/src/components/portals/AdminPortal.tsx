import { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  Building2,
  CheckCircle2,
  FileSearch,
  ShieldAlert,
  Users,
  XCircle,
} from "lucide-react";
import { formatBloodGroup, BloodGroupCode } from "@/lib/compatibility";
import { useApp } from "@/components/AppProvider";

interface AdminData {
  facilities: Array<{
    id: string;
    name: string;
    facilityType: string;
    registrationNumber: string;
    verificationStatus: string;
    city: string;
    user: { email: string; phone: string };
  }>;
  fraudReports: Array<{
    id: string;
    reason: string;
    status: string;
    createdAt: string;
    request: { requestCode: string; patientName: string; status: string };
    reporter: { name: string; role: string };
  }>;
  users: Array<{
    id: string;
    name: string;
    email: string;
    role: string;
    mobileVerified: boolean;
    isActive: boolean;
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    targetType: string;
    detailsJson: string | null;
    createdAt: string;
    actor: { name: string; role: string } | null;
  }>;
  analytics: {
    totalRequests: number;
    escalatedCount: number;
    fulfilledCount: number;
    demandByBloodGroup: Record<string, number>;
    demandByFacility: Record<string, number>;
    donorSupplyByGroup: Record<string, number>;
    permissionConsentRatePct: number;
  };
}

export function AdminPortal() {
  const { user: currentUser } = useApp();
  const [data, setData] = useState<AdminData | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadAdmin = useCallback(async () => {
    const res = await fetch("/api/admin", { credentials: "include", cache: "no-store" });
    if (res.ok) setData(await res.json());
  }, []);

  useEffect(() => {
    void loadAdmin();
  }, [loadAdmin]);

  const adminPatch = async (payload: Record<string, unknown>, msg: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Admin action failed");
      setFeedback(msg);
      await loadAdmin();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Admin action failed");
    } finally {
      setBusy(false);
    }
  };

  if (!data) {
    return <p className="text-sm text-slate-500">Loading administrator console...</p>;
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">Total Requests</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">
            {data.analytics.totalRequests}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">Fulfilled Requests</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-600">
            {data.analytics.fulfilledCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">Escalated Requests</p>
          <p className="mt-1 text-2xl font-extrabold text-rose-600">
            {data.analytics.escalatedCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">Location Consent Rate</p>
          <p className="mt-1 text-2xl font-extrabold text-sky-600">
            {data.analytics.permissionConsentRatePct}%
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-3">
            <BarChart3 className="h-4 w-4 text-red-600" />
            Blood Group Demand vs Available Donor Supply
          </h3>
          <div className="space-y-2.5 text-xs">
            {Object.keys({
              ...data.analytics.demandByBloodGroup,
              ...data.analytics.donorSupplyByGroup,
            }).map((bg) => {
              const demand = data.analytics.demandByBloodGroup[bg] ?? 0;
              const supply = data.analytics.donorSupplyByGroup[bg] ?? 0;
              return (
                <div key={bg} className="grid grid-cols-12 items-center gap-2">
                  <span className="col-span-2 font-bold">
                    {formatBloodGroup(bg as BloodGroupCode)}
                  </span>
                  <div className="col-span-7 flex flex-col gap-1">
                    <div className="h-2 rounded bg-red-100 overflow-hidden">
                      <div
                        className="h-full bg-red-600"
                        style={{ width: `${Math.min(100, demand * 15)}%` }}
                      />
                    </div>
                    <div className="h-2 rounded bg-emerald-100 overflow-hidden">
                      <div
                        className="h-full bg-emerald-600"
                        style={{ width: `${Math.min(100, supply * 15)}%` }}
                      />
                    </div>
                  </div>
                  <span className="col-span-3 text-right text-slate-600">
                    Req {demand}u / {supply} donors
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-3">
            <Building2 className="h-4 w-4 text-sky-600" />
            Hospital & Blood Bank Verification Queue
          </h3>
          <div className="space-y-2.5 max-h-64 overflow-y-auto">
            {data.facilities.map((f) => (
              <div
                key={f.id}
                className="rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-900">{f.name}</p>
                  <p className="text-slate-500">
                    {f.facilityType} • Reg: {f.registrationNumber} • {f.city}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`rounded-full px-2 py-0.5 font-bold ${
                      f.verificationStatus === "VERIFIED"
                        ? "bg-emerald-100 text-emerald-800"
                        : f.verificationStatus === "REJECTED"
                          ? "bg-rose-100 text-rose-800"
                          : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {f.verificationStatus}
                  </span>
                  {f.verificationStatus !== "VERIFIED" && (
                    <button
                      type="button"
                      onClick={() =>
                        void adminPatch(
                          { action: "VERIFY_FACILITY", facilityId: f.id, status: "VERIFIED" },
                          `${f.name} verified.`
                        )
                      }
                      className="rounded bg-emerald-600 px-2 py-1 font-bold text-white hover:bg-emerald-700"
                    >
                      Approve
                    </button>
                  )}
                  {f.verificationStatus === "PENDING" && (
                    <button
                      type="button"
                      onClick={() =>
                        void adminPatch(
                          { action: "VERIFY_FACILITY", facilityId: f.id, status: "REJECTED" },
                          `${f.name} rejected.`
                        )
                      }
                      className="rounded bg-rose-100 px-2 py-1 font-bold text-rose-800"
                    >
                      Reject
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-3">
            <ShieldAlert className="h-4 w-4 text-rose-600" />
            Suspicious Activity & Fraud Reports ({data.fraudReports.length})
          </h3>
          {data.fraudReports.length === 0 ? (
            <p className="text-xs text-slate-500">No suspicious reports filed.</p>
          ) : (
            <div className="space-y-2.5">
              {data.fraudReports.map((fr) => (
                <div
                  key={fr.id}
                  className="rounded-xl border border-rose-200 bg-rose-50/40 p-3 text-xs space-y-2"
                >
                  <div className="flex justify-between font-bold">
                    <span>
                      {fr.request.requestCode} ({fr.request.patientName})
                    </span>
                    <span>{fr.status}</span>
                  </div>
                  <p className="text-slate-700">{fr.reason}</p>
                  {fr.status === "OPEN" && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void adminPatch(
                            { action: "RESOLVE_FRAUD", reportId: fr.id, status: "RESOLVED" },
                            "Fraud report marked RESOLVED."
                          )
                        }
                        className="rounded bg-slate-900 px-2.5 py-1 font-bold text-white"
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void adminPatch(
                            { action: "RESOLVE_FRAUD", reportId: fr.id, status: "DISMISSED" },
                            "Fraud report dismissed."
                          )
                        }
                        className="rounded border border-slate-300 bg-white px-2.5 py-1 font-bold"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-3">
            <Users className="h-4 w-4 text-indigo-600" />
            User Access Management ({data.users.length})
          </h3>
          <div className="max-h-60 overflow-y-auto space-y-2">
            {data.users.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-800">
                    {u.name}{" "}
                    <span className="rounded bg-white px-1.5 py-0.5 text-[10px] ring-1 ring-slate-200">
                      {u.role}
                    </span>
                  </p>
                  <p className="text-slate-500">{u.email}</p>
                </div>
                <button
                  type="button"
                  disabled={busy || (currentUser?.id === u.id && u.isActive)}
                  onClick={() =>
                    void adminPatch(
                      { action: "TOGGLE_USER_ACTIVE", userId: u.id, isActive: !u.isActive },
                      `User ${u.name} ${!u.isActive ? "enabled" : "disabled"}.`
                    )
                  }
                  className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-bold disabled:opacity-50 ${
                    u.isActive ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                  }`}
                >
                  {u.isActive ? (
                    <>
                      <CheckCircle2 className="h-3 w-3" /> Active
                    </>
                  ) : (
                    <>
                      <XCircle className="h-3 w-3" /> Disabled
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-3">
          <FileSearch className="h-4 w-4 text-slate-700" />
          Security & Matching Audit Logs
        </h3>
        <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 text-xs">
          {data.auditLogs.map((log) => (
            <div key={log.id} className="py-2 flex flex-wrap justify-between gap-2">
              <div>
                <span className="font-mono font-bold text-slate-800">{log.action}</span>{" "}
                <span className="text-slate-500">
                  • {log.targetType} • by {log.actor?.name ?? "System"}
                </span>
              </div>
              <span className="text-slate-400">
                {new Date(log.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
