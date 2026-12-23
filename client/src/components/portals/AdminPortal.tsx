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
    return <p className="text-sm text-muted-foreground">Loading administrator console...</p>;
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bc-card p-4">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Total Requests
          </p>
          <p className="font-display mt-1 text-2xl font-extrabold text-foreground">
            {data.analytics.totalRequests}
          </p>
        </div>
        <div className="bc-card p-4">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Fulfilled Requests
          </p>
          <p className="font-display mt-1 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
            {data.analytics.fulfilledCount}
          </p>
        </div>
        <div className="bc-card p-4">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Escalated Requests
          </p>
          <p className="font-display mt-1 text-2xl font-extrabold text-rose-600 dark:text-rose-400">
            {data.analytics.escalatedCount}
          </p>
        </div>
        <div className="bc-card p-4">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Location Consent Rate
          </p>
          <p className="font-display mt-1 text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">
            {data.analytics.permissionConsentRatePct}%
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="bc-card p-5">
          <h3 className="font-display text-base font-bold text-foreground flex items-center gap-2 mb-3">
            <BarChart3 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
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
                  <span className="col-span-2 font-mono font-bold text-foreground">
                    {formatBloodGroup(bg as BloodGroupCode)}
                  </span>
                  <div className="col-span-7 flex flex-col gap-1">
                    <div className="h-2 rounded-full bg-rose-500/15 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-rose-500"
                        style={{ width: `${Math.min(100, demand * 15)}%` }}
                      />
                    </div>
                    <div className="h-2 rounded-full bg-emerald-500/15 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${Math.min(100, supply * 15)}%` }}
                      />
                    </div>
                  </div>
                  <span className="col-span-3 text-right font-mono text-muted-foreground">
                    Req {demand}u / {supply} donors
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bc-card p-5">
          <h3 className="font-display text-base font-bold text-foreground flex items-center gap-2 mb-3">
            <Building2 className="h-4 w-4 text-sky-500" />
            Hospital &amp; Blood Bank Verification Queue
          </h3>
          <div className="space-y-2.5 max-h-64 overflow-y-auto">
            {data.facilities.map((f) => (
              <div
                key={f.id}
                className="rounded-xl border border-border bg-surface-muted/40 p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-bold text-foreground">{f.name}</p>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    {f.facilityType} • Reg: {f.registrationNumber} • {f.city}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                      f.verificationStatus === "VERIFIED"
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : f.verificationStatus === "REJECTED"
                          ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                          : "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                    }`}
                  >
                    {f.verificationStatus}
                  </span>
                  {f.verificationStatus !== "VERIFIED" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void adminPatch(
                          { action: "VERIFY_FACILITY", facilityId: f.id, status: "VERIFIED" },
                          `${f.name} verified.`
                        )
                      }
                      className="rounded-lg bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                    >
                      Approve
                    </button>
                  )}
                  {f.verificationStatus === "PENDING" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void adminPatch(
                          { action: "VERIFY_FACILITY", facilityId: f.id, status: "REJECTED" },
                          `${f.name} rejected.`
                        )
                      }
                      className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 font-semibold text-rose-700 dark:text-rose-300 disabled:opacity-50"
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
        <div className="bc-card p-5">
          <h3 className="font-display text-base font-bold text-foreground flex items-center gap-2 mb-3">
            <ShieldAlert className="h-4 w-4 text-rose-500" />
            Suspicious Activity &amp; Fraud Reports ({data.fraudReports.length})
          </h3>
          {data.fraudReports.length === 0 ? (
            <p className="text-xs text-muted-foreground">No suspicious reports filed.</p>
          ) : (
            <div className="space-y-2.5">
              {data.fraudReports.map((fr) => (
                <div
                  key={fr.id}
                  className="rounded-xl border border-rose-500/30 bg-rose-500/8 p-3 text-xs space-y-2"
                >
                  <div className="flex justify-between font-bold text-foreground">
                    <span>
                      {fr.request.requestCode} ({fr.request.patientName})
                    </span>
                    <span className="font-mono">{fr.status}</span>
                  </div>
                  <p className="text-muted-foreground">{fr.reason}</p>
                  {fr.status === "OPEN" && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void adminPatch(
                            { action: "RESOLVE_FRAUD", reportId: fr.id, status: "RESOLVED" },
                            "Fraud report marked RESOLVED."
                          )
                        }
                        className="rounded-lg bg-indigo-600 px-2.5 py-1 font-semibold text-white hover:bg-indigo-500"
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void adminPatch(
                            { action: "RESOLVE_FRAUD", reportId: fr.id, status: "DISMISSED" },
                            "Fraud report dismissed."
                          )
                        }
                        className="rounded-lg border border-border bg-surface px-2.5 py-1 font-semibold text-foreground"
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

        <div className="bc-card p-5">
          <h3 className="font-display text-base font-bold text-foreground flex items-center gap-2 mb-3">
            <Users className="h-4 w-4 text-indigo-500" />
            User Access Management ({data.users.length})
          </h3>
          <div className="max-h-60 overflow-y-auto space-y-2">
            {data.users.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between rounded-xl border border-border bg-surface-muted/40 px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-bold text-foreground">
                    {u.name}{" "}
                    <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] border border-border text-muted-foreground">
                      {u.role}
                    </span>
                  </p>
                  <p className="font-mono text-[11px] text-muted-foreground">{u.email}</p>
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
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono font-bold disabled:opacity-50 ${
                    u.isActive
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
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

      <div className="bc-card p-5">
        <h3 className="font-display text-base font-bold text-foreground flex items-center gap-2 mb-3">
          <FileSearch className="h-4 w-4 text-indigo-500" />
          Security &amp; Matching Audit Logs
        </h3>
        <div className="max-h-64 overflow-y-auto divide-y divide-border/70 text-xs">
          {data.auditLogs.map((log) => (
            <div key={log.id} className="py-2.5 flex flex-wrap justify-between gap-2">
              <div>
                <span className="font-mono font-bold text-foreground">{log.action}</span>{" "}
                <span className="text-muted-foreground">
                  • {log.targetType} • by {log.actor?.name ?? "System"}
                </span>
              </div>
              <span className="font-mono text-muted-foreground">
                {new Date(log.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
