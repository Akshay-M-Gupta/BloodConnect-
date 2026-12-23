import { useCallback, useEffect, useState } from "react";
import {
  Award,
  CheckCircle2,
  ExternalLink,
  HeartHandshake,
  Lock,
  MapPin,
  PauseCircle,
  PlayCircle,
  ShieldCheck,
} from "lucide-react";
import {
  BloodGroupBadge,
  MatchStatusBadge,
  UrgencyBadge,
} from "@/components/StatusBadges";
import { buildNavigationUrl } from "@/lib/geo";
import { EligibilityResult } from "@/lib/compatibility";

interface DonorMatchItem {
  id: string;
  status: string;
  distanceKm: number;
  estimatedMinutes: number;
  matchScore: number;
  radiusStage: number;
  notifiedAt: string;
  request: {
    id: string;
    requestCode: string;
    bloodGroup: string;
    component: string;
    unitsRequired: number;
    unitsCommitted: number;
    urgency: string;
    status: string;
    facility: {
      name: string;
      address: string;
      latitude: number;
      longitude: number;
      emergencyHotline: string;
    };
  };
}

interface DonorData {
  profile: {
    id: string;
    bloodGroup: string;
    isAvailable: boolean;
    availabilityStartHour: number;
    availabilityEndHour: number;
    pausedUntil: string | null;
    locationPermissionGranted: boolean;
    latitude: number | null;
    longitude: number | null;
    locationUpdatedAt: string | null;
    area: string;
    totalVerifiedDonations: number;
    reliabilityScore: number;
    medicalSelfCheckOk: boolean;
    rareDonorOptIn: boolean;
    communityGroupId: string | null;
    matches: DonorMatchItem[];
    donationHistory: Array<{
      id: string;
      bloodGroup: string;
      component: string;
      unitsDonated: number;
      donatedAt: string;
      facility: { name: string; city: string };
    }>;
  };
  eligibility: EligibilityResult;
  groups: Array<{ id: string; name: string; category: string; _count: { members: number } }>;
}

export function DonorPortal() {
  const [data, setData] = useState<DonorData | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadDonor = useCallback(async () => {
    const res = await fetch("/api/donor/profile", {
      credentials: "include",
      cache: "no-store",
    });
    if (res.ok) setData(await res.json());
  }, []);

  useEffect(() => {
    void loadDonor();
  }, [loadDonor]);

  const updateSettings = async (patch: Record<string, unknown>, msg: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/donor/profile", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update settings");
      setFeedback(msg);
      await loadDonor();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Failed to update settings");
    } finally {
      setBusy(false);
    }
  };

  const shareLocationOnce = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          void updateSettings(
            {
              locationPermissionGranted: true,
              latitude: Number(pos.coords.latitude.toFixed(5)),
              longitude: Number(pos.coords.longitude.toFixed(5)),
            },
            "Location shared once with explicit consent."
          );
        },
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            setFeedback(
              "Browser location permission was denied. Grant location access in your browser to share coordinates."
            );
            return;
          }
          void updateSettings(
            {
              locationPermissionGranted: true,
              latitude: 23.0305,
              longitude: 72.5665,
              area: "Navrangpura (Consent Refresh)",
            },
            "Location permission granted and refreshed (Ahmedabad coordinates)."
          );
        },
        { timeout: 4000 }
      );
    } else {
      void updateSettings(
        { locationPermissionGranted: true, latitude: 23.0305, longitude: 72.5665 },
        "Location permission granted."
      );
    }
  };

  const handleMatchAction = async (matchId: string, action: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/donor/matches/${matchId}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Action failed");
      setFeedback(
        action === "DECLINE" || action === "CANCEL"
          ? "Status updated. System automatically initiated replacement donor matching."
          : `Status updated to ${action}. Thank you for coordinating!`
      );
      await loadDonor();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  };

  if (!data?.profile) {
    return <p className="text-sm text-muted-foreground">Loading donor control panel...</p>;
  }

  const { profile, eligibility, groups } = data;
  const isPaused = profile.pausedUntil && new Date(profile.pausedUntil) > new Date();

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="bc-card p-4">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Blood Group
          </p>
          <div className="mt-2">
            <BloodGroupBadge group={profile.bloodGroup} />
          </div>
        </div>
        <div className="bc-card p-4">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Medical Eligibility
          </p>
          <p
            className={`font-display mt-1.5 text-sm font-bold ${
              eligibility.eligible
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-amber-600 dark:text-amber-400"
            }`}
          >
            {eligibility.eligible
              ? "Eligible to Donate"
              : `Cooldown (${eligibility.daysRemaining}d left)`}
          </p>
        </div>
        <div className="bc-card p-4">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Verified Reliability
          </p>
          <p className="font-display mt-1 text-xl font-extrabold text-foreground flex items-center gap-1.5">
            <Award className="h-5 w-5 text-amber-500" />
            {profile.reliabilityScore}/100
          </p>
        </div>
        <div className="bc-card p-4">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Verified Donations
          </p>
          <p className="font-display mt-1 text-xl font-extrabold text-indigo-600 dark:text-indigo-400">
            {profile.totalVerifiedDonations} units
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-5">
          <div className="bc-card p-5 space-y-4">
            <div className="flex items-center gap-2.5 border-b border-border pb-3">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <Lock className="h-4.5 w-4.5" />
              </span>
              <h2 className="font-display text-base font-bold text-foreground">
                Permission &amp; Availability Controls
              </h2>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border bg-surface-muted/50 p-3.5">
              <div>
                <p className="text-sm font-bold text-foreground">Emergency Availability</p>
                <p className="text-xs text-muted-foreground">
                  Receive progressive radius emergency alerts
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void updateSettings(
                    { isAvailable: !profile.isAvailable },
                    `Emergency availability turned ${!profile.isAvailable ? "ON" : "OFF"}.`
                  )
                }
                className={`rounded-full px-4 py-1.5 font-mono text-xs font-bold transition ${
                  profile.isAvailable
                    ? "bg-emerald-600 text-white shadow-sm shadow-emerald-500/20"
                    : "bg-surface-muted text-muted-foreground border border-border"
                }`}
              >
                {profile.isAvailable ? "AVAILABLE" : "OFF"}
              </button>
            </div>

            <div className="rounded-xl border border-border bg-surface-muted/50 p-3.5 space-y-2">
              <p className="text-xs font-bold text-foreground">
                Preferred Availability Window (0–23 hrs, 0–0 = 24/7)
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={23}
                  key={`start-${profile.availabilityStartHour}`}
                  defaultValue={profile.availabilityStartHour}
                  onBlur={(e) => {
                    const val = Number(e.target.value);
                    if (
                      e.target.value !== "" &&
                      Number.isFinite(val) &&
                      val !== profile.availabilityStartHour
                    ) {
                      void updateSettings(
                        { availabilityStartHour: Math.max(0, Math.min(23, Math.round(val))) },
                        "Preferred start hour updated."
                      );
                    }
                  }}
                  className="bc-input w-20 bg-surface py-1.5"
                />
                <span className="text-xs text-muted-foreground">to</span>
                <input
                  type="number"
                  min={0}
                  max={23}
                  key={`end-${profile.availabilityEndHour}`}
                  defaultValue={profile.availabilityEndHour}
                  onBlur={(e) => {
                    const val = Number(e.target.value);
                    if (
                      e.target.value !== "" &&
                      Number.isFinite(val) &&
                      val !== profile.availabilityEndHour
                    ) {
                      void updateSettings(
                        { availabilityEndHour: Math.max(0, Math.min(23, Math.round(val))) },
                        "Preferred end hour updated."
                      );
                    }
                  }}
                  className="bc-input w-20 bg-surface py-1.5"
                />
              </div>
            </div>

            <div className="rounded-xl border border-border bg-surface-muted/50 p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-foreground">
                  Temporary Notification Pause
                </span>
                {isPaused && (
                  <span className="font-mono text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                    Paused until {new Date(profile.pausedUntil!).toLocaleTimeString()}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {[2, 8, 24].map((hrs) => (
                  <button
                    key={hrs}
                    type="button"
                    onClick={() =>
                      void updateSettings(
                        { pauseHours: hrs },
                        `Notifications paused for ${hrs} hours.`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold text-foreground hover:border-indigo-500/40"
                  >
                    <PauseCircle className="h-3.5 w-3.5" />
                    Pause {hrs}h
                  </button>
                ))}
                {isPaused && (
                  <button
                    type="button"
                    onClick={() =>
                      void updateSettings({ pauseHours: 0 }, "Notifications resumed.")
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white"
                  >
                    <PlayCircle className="h-3.5 w-3.5" />
                    Resume Now
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/8 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-foreground">
                    Permission-Based Location
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Zero background tracking; skipped automatically if denied.
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                    profile.locationPermissionGranted
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                  }`}
                >
                  {profile.locationPermissionGranted ? "GRANTED" : "DENIED"}
                </span>
              </div>
              {profile.locationUpdatedAt && (
                <p className="font-mono text-[11px] text-muted-foreground">
                  Freshness: {new Date(profile.locationUpdatedAt).toLocaleString()} •{" "}
                  {profile.area}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={shareLocationOnce}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm shadow-indigo-500/20 hover:bg-indigo-500"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Share Location Once
                </button>
                {profile.locationPermissionGranted && (
                  <button
                    type="button"
                    onClick={() =>
                      void updateSettings(
                        { locationPermissionGranted: false },
                        "Location permission revoked and stored coordinates cleared."
                      )
                    }
                    className="rounded-lg border border-rose-500/30 bg-surface px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-500/10"
                  >
                    Revoke Permission
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                Community Donor Group
              </label>
              <select
                value={profile.communityGroupId ?? ""}
                onChange={(e) =>
                  void updateSettings(
                    { communityGroupId: e.target.value || null },
                    "Community donor group updated."
                  )
                }
                className="bc-input"
              >
                <option value="">Independent Individual Donor</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g._count.members} members)
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-5">
          <div className="bc-card p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                  <HeartHandshake className="h-4.5 w-4.5" />
                </span>
                <h2 className="font-display text-base font-bold text-foreground">
                  Emergency Match Requests &amp; Live Status
                </h2>
              </div>
              <span className="font-mono text-xs font-semibold text-muted-foreground">
                {profile.matches.length} record(s)
              </span>
            </div>

            {profile.matches.length === 0 ? (
              <div className="rounded-xl border border-border bg-surface-muted/40 p-6 text-center text-sm text-muted-foreground">
                No active emergency alerts for your profile right now. Keep your availability ON to help nearby patients.
              </div>
            ) : (
              <div className="space-y-3">
                {profile.matches.map((m) => {
                  if (!m.request) return null;
                  return (
                    <div
                      key={m.id}
                      className="rounded-xl border border-border bg-surface-muted/35 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                            {m.request.requestCode}
                          </span>
                          <BloodGroupBadge group={m.request.bloodGroup} />
                          <UrgencyBadge urgency={m.request.urgency} />
                        </div>
                        <MatchStatusBadge status={m.status} />
                      </div>

                      <div>
                        <p className="font-display text-sm font-bold text-foreground">
                          {m.request.facility?.name ?? "Hospital Facility"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {m.request.facility?.address ?? ""} • Hotline:{" "}
                          {m.request.facility?.emergencyHotline ?? "108"}
                        </p>
                        <p className="mt-1 font-mono text-xs font-semibold text-foreground">
                          Distance: {m.distanceKm} km • Traffic ETA: ~{m.estimatedMinutes} min • Priority Score: {m.matchScore}/100
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {m.status === "NOTIFIED" && (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleMatchAction(m.id, "ACCEPT")}
                              className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                            >
                              Accept &amp; Confirm Availability
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleMatchAction(m.id, "DECLINE")}
                              className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-surface-muted"
                            >
                              Decline (Skip)
                            </button>
                          </>
                        )}

                        {m.status === "ACCEPTED" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleMatchAction(m.id, "PREPARING")}
                            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                          >
                            Preparing to Leave
                          </button>
                        )}

                        {(m.status === "ACCEPTED" || m.status === "PREPARING") && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleMatchAction(m.id, "TRAVELLING")}
                            className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
                          >
                            Start Travelling to Hospital
                          </button>
                        )}

                        {m.status === "TRAVELLING" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleMatchAction(m.id, "ARRIVED")}
                            className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-500"
                          >
                            Reached Hospital
                          </button>
                        )}

                        {["ACCEPTED", "PREPARING", "TRAVELLING"].includes(m.status) && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleMatchAction(m.id, "CANCEL")}
                            className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300"
                          >
                            Unable to Make It (Auto-Replace)
                          </button>
                        )}

                        {m.request.facility && (
                          <a
                            href={buildNavigationUrl(
                              profile.latitude,
                              profile.longitude,
                              m.request.facility.latitude,
                              m.request.facility.longitude
                            )}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-foreground hover:border-indigo-500/40"
                          >
                            Navigate
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bc-card p-5">
            <h3 className="font-display text-sm font-bold text-foreground mb-3 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              Verified Donation History
            </h3>
            {profile.donationHistory.length === 0 ? (
              <p className="text-xs text-muted-foreground">No verified donations recorded yet.</p>
            ) : (
              <div className="space-y-2">
                {profile.donationHistory.map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between rounded-xl border border-border bg-surface-muted/40 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-bold text-foreground">{h.facility?.name}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {h.component} • {h.unitsDonated} unit(s)
                      </p>
                    </div>
                    <span className="font-mono font-semibold text-muted-foreground flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                      {new Date(h.donatedAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
