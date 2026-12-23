import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Droplet,
  FlaskConical,
  Hospital,
  Lock,
  MapPin,
  ShieldAlert,
  Users,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { RadiusRadarMap } from "@/components/RadiusRadarMap";
import {
  BloodGroupBadge,
  RequestStatusBadge,
  UrgencyBadge,
} from "@/components/StatusBadges";

interface OverviewData {
  stats: {
    activeRequestsCount: number;
    verifiedFacilitiesCount: number;
    availableDonorsCount: number;
    totalDonorsCount: number;
  };
  communityGroups: Array<{
    id: string;
    name: string;
    category: string;
    city: string;
    description: string;
    _count: { members: number };
  }>;
  recentRequests: Array<{
    id: string;
    requestCode: string;
    bloodGroup: string;
    component: string;
    unitsRequired: number;
    unitsCommitted: number;
    urgency: string;
    status: string;
    currentRadiusKm: number;
    facility: {
      id: string;
      name: string;
      city: string;
      latitude: number;
      longitude: number;
    };
    matches: Array<{
      id: string;
      status: string;
      distanceKm: number;
      estimatedMinutes: number;
    }>;
  }>;
  donorsForRadar: Array<{
    id: string;
    bloodGroup: string;
    isAvailable: boolean;
    latitude: number | null;
    longitude: number | null;
    area: string;
  }>;
}

export function HomePage() {
  const { dict, user } = useApp();
  const [data, setData] = useState<OverviewData | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/overview", { credentials: "include", cache: "no-store" })
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) {
          throw new Error(json.error || "Failed to load overview");
        }
        setData(json);
      })
      .catch((err) => {
        console.error(err);
        setApiError(err instanceof Error ? err.message : "Failed to connect to API");
      });
  }, []);

  const primaryReq = data?.recentRequests?.[0];
  const radarCenterLat = primaryReq?.facility?.latitude ?? 23.0217;
  const radarCenterLon = primaryReq?.facility?.longitude ?? 72.57;
  const radarHospital =
    primaryReq?.facility?.name ?? "SVP Institute of Medical Sciences";
  const radarRadius = primaryReq?.currentRadiusKm ?? 2.5;

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-border/70 bg-background py-14 sm:py-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 h-72 w-[44rem] rounded-full bg-gradient-to-tr from-indigo-500/15 via-sky-400/10 to-emerald-400/10 blur-3xl"
        />
        <div className="relative mx-auto max-w-6xl px-4 sm:px-6 space-y-8">
          {apiError && (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs font-medium text-amber-800 dark:text-amber-300">
              <strong>Backend Setup Notice:</strong> {apiError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                {dict.heroBadge}
              </div>

              <h1 className="font-display text-3xl sm:text-4xl lg:text-[46px] font-extrabold tracking-tight text-foreground leading-[1.1]">
                {dict.heroTitle}
              </h1>

              <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-2xl">
                {dict.heroSubtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to={user ? "/portal" : "/login"}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white shadow-sm shadow-indigo-500/25 hover:bg-indigo-500"
                >
                  <Droplet className="h-4 w-4" />
                  {dict.createEmergencyBtn}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/portal"
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-surface px-5 text-sm font-semibold text-foreground hover:border-indigo-500/40 hover:bg-surface-muted/60"
                >
                  <ShieldAlert className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  {dict.donorPortalBtn}
                </Link>
                <Link
                  to="/simulation"
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-surface-muted/70 px-4 text-sm font-semibold text-foreground hover:border-indigo-500/40"
                >
                  <FlaskConical className="h-4 w-4 text-sky-500" />
                  {dict.runSimulationBtn}
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-2">
                <div className="bc-card p-4">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {dict.activeRequests}
                  </p>
                  <p className="font-display mt-1.5 text-2xl font-extrabold text-rose-600 dark:text-rose-400">
                    {data?.stats.activeRequestsCount ?? "—"}
                  </p>
                </div>
                <div className="bc-card p-4">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {dict.verifiedBanks}
                  </p>
                  <p className="font-display mt-1.5 text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">
                    {data?.stats.verifiedFacilitiesCount ?? "—"}
                  </p>
                </div>
                <div className="bc-card p-4">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {dict.availableDonors}
                  </p>
                  <p className="font-display mt-1.5 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                    {data
                      ? `${data.stats.availableDonorsCount}/${data.stats.totalDonorsCount}`
                      : "—"}
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <RadiusRadarMap
                centerLat={radarCenterLat}
                centerLon={radarCenterLon}
                hospitalName={radarHospital}
                activeRadiusKm={radarRadius}
                donors={data?.donorsForRadar ?? []}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Core Architecture Section */}
      <section className="border-b border-border/70 bg-surface-muted/35 py-14 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="bc-eyebrow">System Architecture</p>
              <h2 className="font-display mt-1 text-2xl sm:text-3xl font-bold text-foreground">
                Intelligent Emergency Coordination
              </h2>
            </div>
            <p className="text-sm text-muted-foreground max-w-md">
              Built for rapid clinical response with zero background GPS tracking and real-time fallback escalation.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="bc-card bc-card-hover p-6">
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                <MapPin className="h-5 w-5" />
              </div>
              <h3 className="font-display text-base font-bold text-foreground">
                {dict.radiusTitle}
              </h3>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                {dict.radiusDesc}
              </p>
            </div>

            <div className="bc-card bc-card-hover p-6">
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <Lock className="h-5 w-5" />
              </div>
              <h3 className="font-display text-base font-bold text-foreground">
                {dict.privacyTitle}
              </h3>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                {dict.privacyDesc}
              </p>
            </div>

            <div className="bc-card bc-card-hover p-6">
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
                <Users className="h-5 w-5" />
              </div>
              <h3 className="font-display text-base font-bold text-foreground">
                {dict.multiDonorTitle}
              </h3>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                {dict.multiDonorDesc}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Live Feed & Community Circles Section */}
      <section className="bg-background py-14 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8 bc-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
              <div>
                <p className="bc-eyebrow">Real-Time Dispatch</p>
                <h2 className="font-display mt-0.5 text-xl font-bold text-foreground flex items-center gap-2">
                  <Activity className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                  Live Emergency Request Feed
                </h2>
              </div>
              <Link
                to="/portal"
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                Manage in Portal →
              </Link>
            </div>

            <div className="space-y-3">
              {!data ? (
                <p className="text-sm text-muted-foreground">Loading emergency feed...</p>
              ) : data.recentRequests.length === 0 ? (
                <p className="text-sm text-muted-foreground">No active emergency requests.</p>
              ) : (
                data.recentRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-border bg-surface-muted/40 p-4 hover:border-indigo-500/40 transition"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-muted-foreground">
                          {req.requestCode}
                        </span>
                        <BloodGroupBadge group={req.bloodGroup} />
                        <UrgencyBadge urgency={req.urgency} />
                        <RequestStatusBadge status={req.status} />
                      </div>
                      <p className="text-sm font-semibold text-foreground">
                        {req.facility?.name} •{" "}
                        <span className="font-mono text-xs text-muted-foreground">
                          {req.component}
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground flex flex-wrap items-center gap-3">
                        <span>
                          Commitments:{" "}
                          <strong className="text-foreground">
                            {req.unitsCommitted}/{req.unitsRequired} units
                          </strong>
                        </span>
                        <span>Radius Ring: {req.currentRadiusKm} km</span>
                        <span>Matches Tracked: {req.matches.length}</span>
                      </p>
                    </div>
                    <Link
                      to="/portal"
                      className="shrink-0 rounded-lg border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-foreground hover:border-indigo-500/40 text-center"
                    >
                      Open Tracker
                    </Link>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="lg:col-span-4 space-y-5">
            <div className="bc-card p-6 space-y-4">
              <div>
                <p className="bc-eyebrow">Verified Networks</p>
                <h2 className="font-display mt-0.5 text-lg font-bold text-foreground flex items-center gap-2">
                  <Users className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  Community Donor Circles
                </h2>
              </div>
              <div className="space-y-3">
                {data?.communityGroups.map((g) => (
                  <div
                    key={g.id}
                    className="rounded-xl border border-border bg-surface-muted/45 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-foreground">{g.name}</p>
                      <span className="shrink-0 rounded-full border border-border bg-surface px-2 py-0.5 font-mono text-[11px] font-semibold text-muted-foreground">
                        {g._count.members} donors
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{g.description}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
              <div className="mb-1.5 flex items-center gap-1.5 font-bold">
                <Hospital className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                Clinical Responsibility Notice
              </div>
              {dict.medicalDisclaimer}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
