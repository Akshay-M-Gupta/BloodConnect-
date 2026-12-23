import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Expand,
  FileText,
  PlusCircle,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import {
  ALL_BLOOD_GROUPS,
  ALL_COMPONENTS,
  formatBloodGroup,
} from "@/lib/compatibility";
import {
  BloodGroupBadge,
  MatchStatusBadge,
  RequestStatusBadge,
  UrgencyBadge,
} from "@/components/StatusBadges";
import { RadiusRadarMap } from "@/components/RadiusRadarMap";

interface FacilityOption {
  id: string;
  name: string;
  city: string;
  latitude: number;
  longitude: number;
  facilityType: string;
}

interface BloodRequestItem {
  id: string;
  requestCode: string;
  patientName: string;
  patientAge: number;
  bloodGroup: string;
  component: string;
  unitsRequired: number;
  unitsCommitted: number;
  urgency: string;
  isRareGroup: boolean;
  medicalDocNote: string;
  medicalDocRef: string | null;
  duplicateWarning: boolean;
  fraudFlagged: boolean;
  status: string;
  currentRadiusStage: number;
  currentRadiusKm: number;
  escalationReason: string | null;
  facility: FacilityOption;
  matches: Array<{
    id: string;
    status: string;
    distanceKm: number;
    estimatedMinutes: number;
    matchScore: number;
    radiusStage: number;
    donor: {
      id: string;
      bloodGroup: string;
      area: string;
      reliabilityScore: number;
      user: { id: string; name: string };
    } | null;
  }>;
}

export function PatientPortal() {
  const { user, refreshSession } = useApp();
  const [facilities, setFacilities] = useState<FacilityOption[]>([]);
  const [requests, setRequests] = useState<BloodRequestItem[]>([]);
  const [selectedReqId, setSelectedReqId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [otp, setOtp] = useState("123456");

  const [facilityId, setFacilityId] = useState("");
  const [patientName, setPatientName] = useState("");
  const [patientAge, setPatientAge] = useState(42);
  const [bloodGroup, setBloodGroup] = useState("O_POS");
  const [component, setComponent] = useState("PRBC");
  const [unitsRequired, setUnitsRequired] = useState(2);
  const [urgency, setUrgency] = useState("CRITICAL");
  const [trafficMultiplier, setTrafficMultiplier] = useState(1.25);
  const [medicalDocNote, setMedicalDocNote] = useState("");
  const [medicalDocRef, setMedicalDocRef] = useState("HOSP-REQ-2026.pdf");

  const loadData = useCallback(async () => {
    const [invRes, reqRes] = await Promise.all([
      fetch("/api/inventory", { credentials: "include", cache: "no-store" }),
      fetch("/api/requests", { credentials: "include", cache: "no-store" }),
    ]);
    if (invRes.ok) {
      const invData = await invRes.json();
      const list: FacilityOption[] = invData.facilities ?? [];
      setFacilities(list);
      if (list.length > 0) {
        setFacilityId((prev) => prev || list[0].id);
      }
    }
    if (reqRes.ok) {
      const reqData = await reqRes.json();
      const list: BloodRequestItem[] = reqData.requests ?? [];
      setRequests(list);
      if (list.length > 0) {
        setSelectedReqId((prev) => prev || list[0].id);
      }
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleVerifyMobile = async () => {
    setFeedback(null);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "verify_mobile", otp }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Verification failed");
      await refreshSession();
      setFeedback("Mobile number verified successfully.");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Verification failed");
    }
  };

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          facilityId,
          patientName,
          patientAge,
          bloodGroup,
          component,
          unitsRequired,
          urgency,
          trafficMultiplier,
          medicalDocNote,
          medicalDocRef,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit request");
      setPatientName("");
      setMedicalDocNote("");
      setSelectedReqId(data.request.id);
      setFeedback(
        data.duplicateWarning
          ? `Request ${data.request.requestCode} submitted (Duplicate check warning flagged for hospital review).`
          : `Request ${data.request.requestCode} submitted and sent for hospital verification.`
      );
      await loadData();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Error submitting request");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestAction = async (id: string, action: string) => {
    setActionBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/requests/${id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");
      setFeedback(data.message || `Updated request (${action}).`);
      await loadData();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Failed to update request");
    } finally {
      setActionBusy(false);
    }
  };

  const activeReq = requests.find((r) => r.id === selectedReqId) ?? requests[0];

  return (
    <div className="space-y-6">
      {user && !user.mobileVerified && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="text-xs text-amber-900 dark:text-amber-200">
            <strong>Mobile Verification Recommended:</strong> Verify your mobile number to strengthen emergency authenticity.
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              className="w-24 rounded-lg border border-amber-500/30 bg-surface px-2.5 py-1 font-mono text-xs text-foreground"
            />
            <button
              type="button"
              onClick={handleVerifyMobile}
              className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500"
            >
              Verify OTP
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-3 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form onSubmit={handleCreateRequest} className="lg:col-span-5 bc-card p-5 space-y-3.5 h-fit">
          <div className="flex items-center gap-2.5 border-b border-border pb-3">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              <PlusCircle className="h-4.5 w-4.5" />
            </span>
            <h2 className="font-display text-base font-bold text-foreground">
              Create Emergency Blood Request
            </h2>
          </div>

          <div>
            <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Hospital / Facility Location
            </label>
            <select
              required
              value={facilityId}
              onChange={(e) => setFacilityId(e.target.value)}
              className="bc-input"
            >
              {facilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.city})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Patient Name
              </label>
              <input
                type="text"
                required
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="e.g., Sureshbhai Patel"
                className="bc-input"
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Age
              </label>
              <input
                type="number"
                min={1}
                max={110}
                value={patientAge}
                onChange={(e) => setPatientAge(Number(e.target.value))}
                className="bc-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Blood Group
              </label>
              <select
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
                className="bc-input"
              >
                {ALL_BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {formatBloodGroup(bg)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Component
              </label>
              <select
                value={component}
                onChange={(e) => setComponent(e.target.value)}
                className="bc-input"
              >
                {ALL_COMPONENTS.map((c) => (
                  <option key={c} value={c}>
                    {c.replace("_", " ")}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Units
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={unitsRequired}
                onChange={(e) => setUnitsRequired(Number(e.target.value))}
                className="bc-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Urgency
              </label>
              <select
                value={urgency}
                onChange={(e) => setUrgency(e.target.value)}
                className="bc-input"
              >
                <option value="CRITICAL">CRITICAL (Immediate)</option>
                <option value="HIGH">HIGH (Within 2 hrs)</option>
                <option value="MODERATE">MODERATE (Scheduled)</option>
              </select>
            </div>
            <div>
              <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Traffic Condition
              </label>
              <select
                value={trafficMultiplier}
                onChange={(e) => setTrafficMultiplier(Number(e.target.value))}
                className="bc-input"
              >
                <option value={1.0}>Clear Roads (1.0x)</option>
                <option value={1.25}>Moderate Traffic (1.25x)</option>
                <option value={1.65}>Peak Congestion (1.65x)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Doctor / Requisition Note
            </label>
            <textarea
              required
              rows={2}
              value={medicalDocNote}
              onChange={(e) => setMedicalDocNote(e.target.value)}
              placeholder="Ward / ICU bed #, attending doctor name, requisition ID..."
              className="bc-input"
            />
          </div>

          <div>
            <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Supporting Document Reference
            </label>
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
              <input
                type="text"
                value={medicalDocRef}
                onChange={(e) => setMedicalDocRef(e.target.value)}
                className="bc-input font-mono text-xs"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 rounded-xl bg-indigo-600 text-sm font-semibold text-white shadow-sm shadow-indigo-500/25 hover:bg-indigo-500 disabled:opacity-60"
          >
            {submitting ? "Submitting..." : "Submit Emergency Blood Request"}
          </button>

          <Link
            to="/inventory"
            className="block text-center text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            Check Blood Bank Stock Availability →
          </Link>
        </form>

        <div className="lg:col-span-7 space-y-5">
          {activeReq && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
              <div className="md:col-span-7 bc-card p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                      {activeReq.requestCode}
                    </span>
                    <h3 className="font-display text-base font-bold text-foreground mt-0.5">
                      {activeReq.patientName} • {activeReq.facility?.name}
                    </h3>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <BloodGroupBadge group={activeReq.bloodGroup} />
                    <UrgencyBadge urgency={activeReq.urgency} />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <RequestStatusBadge status={activeReq.status} />
                  <span className="font-mono text-xs font-semibold text-muted-foreground">
                    Committed: {activeReq.unitsCommitted}/{activeReq.unitsRequired} units
                  </span>
                  <span className="font-mono text-xs font-semibold text-muted-foreground">
                    • Radius: {activeReq.currentRadiusKm} km (Stage{" "}
                    {activeReq.currentRadiusStage + 1})
                  </span>
                </div>

                {activeReq.duplicateWarning && (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    Duplicate request check triggered: similar recent request exists at this hospital.
                  </div>
                )}

                {activeReq.escalationReason && (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-800 dark:text-rose-300">
                    <strong>Escalated:</strong> {activeReq.escalationReason}
                  </div>
                )}

                <div>
                  <p className="bc-eyebrow mb-2">
                    Coordinated Donors ({activeReq.matches.length})
                  </p>
                  {activeReq.matches.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Awaiting hospital verification or matching round dispatch.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-56 overflow-y-auto">
                      {activeReq.matches.map((m) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between rounded-xl border border-border bg-surface-muted/45 p-2.5 text-xs"
                        >
                          <div>
                            <p className="font-bold text-foreground">
                              {m.donor?.user?.name ?? "Matched Donor"}{" "}
                              {m.donor?.bloodGroup && (
                                <span className="font-mono text-muted-foreground font-normal">
                                  ({formatBloodGroup(m.donor.bloodGroup as never)})
                                </span>
                              )}
                            </p>
                            <p className="font-mono text-[11px] text-muted-foreground">
                              {m.distanceKm > 0
                                ? `${m.distanceKm} km • ETA ${m.estimatedMinutes}m • Score ${m.matchScore}`
                                : "Location consent skipped"}
                            </p>
                          </div>
                          <MatchStatusBadge status={m.status} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {activeReq.status !== "CANCELLED" &&
                  activeReq.status !== "FULFILLED" && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
                      {activeReq.status !== "PENDING_VERIFICATION" && (
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() =>
                            void handleRequestAction(activeReq.id, "EXPAND_RADIUS")
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm shadow-indigo-500/20 hover:bg-indigo-500 disabled:opacity-60"
                        >
                          <Expand className="h-3.5 w-3.5" />
                          Expand Search Radius
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void handleRequestAction(activeReq.id, "ESCALATE")}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-500/20 disabled:opacity-60"
                      >
                        <ShieldAlert className="h-3.5 w-3.5" />
                        Escalate to Blood Bank
                      </button>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void handleRequestAction(activeReq.id, "CANCEL")}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-surface-muted disabled:opacity-60"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                    </div>
                  )}
              </div>

              <div className="md:col-span-5">
                {activeReq.facility && (
                  <RadiusRadarMap
                    centerLat={activeReq.facility.latitude}
                    centerLon={activeReq.facility.longitude}
                    hospitalName={activeReq.facility.name}
                    activeRadiusKm={activeReq.currentRadiusKm}
                    donors={[]}
                  />
                )}
              </div>
            </div>
          )}

          <div className="bc-card p-4">
            <h3 className="font-display text-sm font-bold text-foreground mb-3">
              All Emergency Requests ({requests.length})
            </h3>
            <div className="space-y-2">
              {requests.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedReqId(r.id)}
                  className={`w-full text-left rounded-xl border p-3 transition flex flex-wrap items-center justify-between gap-2 ${
                    activeReq?.id === r.id
                      ? "border-indigo-500/50 bg-indigo-500/10"
                      : "border-border bg-surface-muted/35 hover:border-indigo-500/30"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-muted-foreground">
                      {r.requestCode}
                    </span>
                    <BloodGroupBadge group={r.bloodGroup} />
                    <span className="text-xs font-bold text-foreground">
                      {r.patientName}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-muted-foreground">
                      {r.unitsCommitted}/{r.unitsRequired} units
                    </span>
                    <RequestStatusBadge status={r.status} />
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
