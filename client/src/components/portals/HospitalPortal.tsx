import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Expand,
  Flag,
  Play,
  ShieldAlert,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import {
  BloodGroupBadge,
  MatchStatusBadge,
  RequestStatusBadge,
  UrgencyBadge,
} from "@/components/StatusBadges";
import { formatBloodGroup } from "@/lib/compatibility";

interface HospitalRequest {
  id: string;
  requestCode: string;
  patientName: string;
  patientAge: number;
  bloodGroup: string;
  component: string;
  unitsRequired: number;
  unitsCommitted: number;
  urgency: string;
  medicalDocNote: string;
  medicalDocRef: string | null;
  duplicateWarning: boolean;
  fraudFlagged: boolean;
  status: string;
  currentRadiusStage: number;
  currentRadiusKm: number;
  escalationReason: string | null;
  facility: { id: string; name: string; city: string };
  matches: Array<{
    id: string;
    status: string;
    distanceKm: number;
    estimatedMinutes: number;
    matchScore: number;
    donor: {
      bloodGroup: string;
      reliabilityScore: number;
      user: { name: string };
    } | null;
  }>;
}

export function HospitalPortal() {
  const { user } = useApp();
  const [requests, setRequests] = useState<HospitalRequest[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    const res = await fetch("/api/requests", { credentials: "include", cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setRequests(data.requests ?? []);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const runRequestAction = async (id: string, action: string, reason?: string) => {
    setBusyId(id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/requests/${id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");
      setFeedback(data.message || `Action ${action} applied.`);
      await loadRequests();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusyId(null);
    }
  };

  const completeDonorMatch = async (matchId: string) => {
    setBusyId(matchId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/donor/matches/${matchId}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "COMPLETED" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to verify donation completion");
      setFeedback("Donation verified as COMPLETED. Donor history & reliability updated.");
      await loadRequests();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Failed to complete match");
    } finally {
      setBusyId(null);
    }
  };

  const pendingQueue = requests.filter((r) => r.status === "PENDING_VERIFICATION");
  const escalatedQueue = requests.filter((r) => r.status === "ESCALATED");
  const activeQueue = requests.filter(
    (r) =>
      r.status !== "PENDING_VERIFICATION" &&
      r.status !== "ESCALATED" &&
      r.status !== "CANCELLED"
  );

  return (
    <div className="space-y-6">
      <div className="bc-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-indigo-500/10 p-3 text-indigo-600 dark:text-indigo-400">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-extrabold text-foreground">
                {user?.facility?.name ?? user?.name}
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                  user?.facility?.verificationStatus === "VERIFIED"
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                }`}
              >
                {user?.facility?.verificationStatus ?? "STAFF"}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Role: {user?.role.replace("_", " ")} • Validate medical documents, coordinate donor arrivals, and manage inventory.
            </p>
          </div>
        </div>
        <Link
          to="/inventory"
          className="inline-flex h-10 shrink-0 items-center rounded-xl bg-indigo-600 px-4 text-xs font-semibold text-white shadow-sm shadow-indigo-500/25 hover:bg-indigo-500"
        >
          Manage Blood Component Inventory →
        </Link>
      </div>

      {feedback && (
        <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-3 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
          {feedback}
        </div>
      )}

      {escalatedQueue.length > 0 && (
        <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-5 space-y-3">
          <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300 font-bold">
            <ShieldAlert className="h-5 w-5" />
            Escalated Emergency Requests ({escalatedQueue.length})
          </div>
          {escalatedQueue.map((req) => (
            <div
              key={req.id}
              className="rounded-xl border border-border bg-surface p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="text-xs space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-foreground">{req.requestCode}</span>
                  <BloodGroupBadge group={req.bloodGroup} />
                  <span className="font-bold text-foreground">{req.facility?.name}</span>
                </div>
                <p className="text-rose-700 dark:text-rose-300">{req.escalationReason}</p>
              </div>
              <Link
                to="/inventory"
                className="shrink-0 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
              >
                Allocate From Blood Bank
              </Link>
            </div>
          ))}
        </div>
      )}

      <div className="bc-card p-5 space-y-3">
        <h3 className="font-display text-base font-bold text-foreground">
          Pending Medical Document Verification ({pendingQueue.length})
        </h3>
        {pendingQueue.length === 0 ? (
          <p className="text-xs text-muted-foreground">All incoming requests are verified.</p>
        ) : (
          <div className="space-y-3">
            {pendingQueue.map((req) => (
              <div
                key={req.id}
                className="rounded-xl border border-amber-500/30 bg-amber-500/8 p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-muted-foreground">
                      {req.requestCode}
                    </span>
                    <BloodGroupBadge group={req.bloodGroup} />
                    <UrgencyBadge urgency={req.urgency} />
                    <span className="text-sm font-bold text-foreground">
                      {req.patientName} ({req.unitsRequired} units {req.component})
                    </span>
                  </div>
                  <RequestStatusBadge status={req.status} />
                </div>

                <p className="text-xs text-muted-foreground">
                  <strong className="text-foreground">Requisition:</strong> {req.medicalDocNote} •{" "}
                  <span className="font-mono">{req.medicalDocRef}</span>
                </p>

                {req.duplicateWarning && (
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Duplicate check flagged: verify before dispatching donors.
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === req.id}
                    onClick={() => void runRequestAction(req.id, "VERIFY_AND_DISPATCH")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Verify &amp; Launch Progressive Matching
                  </button>
                  <button
                    type="button"
                    disabled={busyId === req.id}
                    onClick={() =>
                      void runRequestAction(
                        req.id,
                        "FLAG_FRAUD",
                        "Flagged during hospital document verification."
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-surface px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-500/10"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    Flag Suspicious
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bc-card p-5 space-y-4">
        <h3 className="font-display text-base font-bold text-foreground">
          Active Donor Coordination ({activeQueue.length})
        </h3>
        <div className="space-y-4">
          {activeQueue.map((req) => (
            <div key={req.id} className="rounded-xl border border-border bg-surface-muted/30 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    {req.requestCode}
                  </span>
                  <BloodGroupBadge group={req.bloodGroup} />
                  <span className="text-sm font-bold text-foreground">
                    {req.patientName} • {req.facility?.name}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-muted-foreground">
                    {req.unitsCommitted}/{req.unitsRequired} units • {req.currentRadiusKm} km
                  </span>
                  <RequestStatusBadge status={req.status} />
                </div>
              </div>

              <div className="space-y-2">
                {req.matches.map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-bold text-foreground">
                        {m.donor?.user?.name ?? "Matched Donor"}
                      </span>{" "}
                      <span className="font-mono text-muted-foreground">
                        ({m.donor?.bloodGroup ? formatBloodGroup(m.donor.bloodGroup as never) : "—"} • {m.distanceKm} km • ETA {m.estimatedMinutes}m)
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MatchStatusBadge status={m.status} />
                      {["ACCEPTED", "PREPARING", "TRAVELLING", "ARRIVED"].includes(
                        m.status
                      ) && (
                        <button
                          type="button"
                          disabled={busyId === m.id}
                          onClick={() => void completeDonorMatch(m.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          Verify Donation Complete
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {req.status !== "FULFILLED" && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === req.id}
                    onClick={() => void runRequestAction(req.id, "EXPAND_RADIUS")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
                  >
                    <Expand className="h-3.5 w-3.5" />
                    Expand Radius Ring
                  </button>
                  <button
                    type="button"
                    disabled={busyId === req.id}
                    onClick={() => void runRequestAction(req.id, "ESCALATE")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 disabled:opacity-60"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Escalate
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
