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
    };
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
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-red-50 p-3 text-red-600">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-extrabold text-slate-900">
                {user?.facility?.name ?? user?.name}
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  user?.facility?.verificationStatus === "VERIFIED"
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {user?.facility?.verificationStatus ?? "STAFF"}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Role: {user?.role.replace("_", " ")} • Validate medical documents, coordinate donor arrivals, and manage inventory.
            </p>
          </div>
        </div>
        <Link
          to="/inventory"
          className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
        >
          Manage Blood Component Inventory →
        </Link>
      </div>

      {feedback && (
        <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs font-semibold text-sky-900">
          {feedback}
        </div>
      )}

      {escalatedQueue.length > 0 && (
        <div className="rounded-2xl border border-rose-300 bg-rose-50 p-5 space-y-3">
          <div className="flex items-center gap-2 text-rose-900 font-bold">
            <ShieldAlert className="h-5 w-5 text-rose-600" />
            Escalated Emergency Requests ({escalatedQueue.length})
          </div>
          {escalatedQueue.map((req) => (
            <div
              key={req.id}
              className="rounded-xl bg-white border border-rose-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="text-xs space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold">{req.requestCode}</span>
                  <BloodGroupBadge group={req.bloodGroup} />
                  <span className="font-bold text-slate-800">{req.facility?.name}</span>
                </div>
                <p className="text-rose-800">{req.escalationReason}</p>
              </div>
              <Link
                to="/inventory"
                className="shrink-0 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
              >
                Allocate From Blood Bank
              </Link>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
        <h3 className="text-base font-bold text-slate-900">
          Pending Medical Document Verification ({pendingQueue.length})
        </h3>
        {pendingQueue.length === 0 ? (
          <p className="text-xs text-slate-500">All incoming requests are verified.</p>
        ) : (
          <div className="space-y-3">
            {pendingQueue.map((req) => (
              <div
                key={req.id}
                className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-600">
                      {req.requestCode}
                    </span>
                    <BloodGroupBadge group={req.bloodGroup} />
                    <UrgencyBadge urgency={req.urgency} />
                    <span className="text-sm font-bold text-slate-900">
                      {req.patientName} ({req.unitsRequired} units {req.component})
                    </span>
                  </div>
                  <RequestStatusBadge status={req.status} />
                </div>

                <p className="text-xs text-slate-700">
                  <strong>Requisition:</strong> {req.medicalDocNote} •{" "}
                  <span className="font-mono">{req.medicalDocRef}</span>
                </p>

                {req.duplicateWarning && (
                  <p className="text-xs font-semibold text-amber-800 flex items-center gap-1">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Duplicate check flagged: verify before dispatching donors.
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === req.id}
                    onClick={() => void runRequestAction(req.id, "VERIFY_AND_DISPATCH")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Verify & Launch Progressive Matching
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
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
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

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
        <h3 className="text-base font-bold text-slate-900">
          Active Donor Coordination ({activeQueue.length})
        </h3>
        <div className="space-y-4">
          {activeQueue.map((req) => (
            <div key={req.id} className="rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-slate-500">
                    {req.requestCode}
                  </span>
                  <BloodGroupBadge group={req.bloodGroup} />
                  <span className="text-sm font-bold text-slate-900">
                    {req.patientName} • {req.facility?.name}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-600">
                    {req.unitsCommitted}/{req.unitsRequired} units • {req.currentRadiusKm} km
                  </span>
                  <RequestStatusBadge status={req.status} />
                </div>
              </div>

              <div className="space-y-2">
                {req.matches.map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-800">
                        {m.donor?.user?.name ?? "Matched Donor"}
                      </span>{" "}
                      <span className="text-slate-500">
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
                          className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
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
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    <Expand className="h-3.5 w-3.5" />
                    Expand Radius Ring
                  </button>
                  <button
                    type="button"
                    disabled={busyId === req.id}
                    onClick={() => void runRequestAction(req.id, "ESCALATE")}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-100 px-3 py-1.5 text-xs font-bold text-rose-800"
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
