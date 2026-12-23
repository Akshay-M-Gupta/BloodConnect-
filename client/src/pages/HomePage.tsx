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
  Radio,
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
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-10">
      {apiError && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs font-medium text-amber-950">
          <strong>Backend Setup Notice:</strong> {apiError}
        </div>
      )}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-center">
        <div className="lg:col-span-7 space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full bg-red-50 px-3.5 py-1.5 text-xs font-bold text-red-700 ring-1 ring-red-200">
            <Radio className="h-3.5 w-3.5 animate-pulse" />
            {dict.heroBadge}
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.15]">
            {dict.heroTitle}
          </h1>

          <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
            {dict.heroSubtitle}
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              to={user ? "/portal" : "/login"}
              className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-red-700 transition"
            >
              <Droplet className="h-4 w-4" />
              {dict.createEmergencyBtn}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/portal"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-800 hover:bg-slate-50 transition"
            >
              <ShieldAlert className="h-4 w-4 text-red-600" />
              {dict.donorPortalBtn}
            </Link>
            <Link
              to="/simulation"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-900 px-5 py-3 text-sm font-bold text-white hover:bg-slate-800 transition"
            >
              <FlaskConical className="h-4 w-4 text-sky-400" />
              {dict.runSimulationBtn}
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-3">
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
              <p className="text-xs font-medium text-slate-500">{dict.activeRequests}</p>
              <p className="mt-1 text-2xl font-extrabold text-red-600">
                {data?.stats.activeRequestsCount ?? "—"}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
              <p className="text-xs font-medium text-slate-500">{dict.verifiedBanks}</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {data?.stats.verifiedFacilitiesCount ?? "—"}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
              <p className="text-xs font-medium text-slate-500">{dict.availableDonors}</p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-600">
                {data ? `${data.stats.availableDonorsCount}/${data.stats.totalDonorsCount}` : "—"}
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
      </section>

      <section className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-600">
            <MapPin className="h-5 w-5" />
          </div>
          <h2 className="text-base font-bold text-slate-900">{dict.radiusTitle}</h2>
          <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{dict.radiusDesc}</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <Lock className="h-5 w-5" />
          </div>
          <h2 className="text-base font-bold text-slate-900">{dict.privacyTitle}</h2>
          <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{dict.privacyDesc}</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
            <Users className="h-5 w-5" />
          </div>
          <h2 className="text-base font-bold text-slate-900">{dict.multiDonorTitle}</h2>
          <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{dict.multiDonorDesc}</p>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-red-600" />
              <h2 className="text-lg font-bold text-slate-900">
                Live Emergency Request Feed
              </h2>
            </div>
            <Link to="/portal" className="text-xs font-bold text-red-600 hover:text-red-700">
              Manage in Portal →
            </Link>
          </div>

          <div className="space-y-3">
            {!data ? (
              <p className="text-sm text-slate-500">Loading emergency feed...</p>
            ) : data.recentRequests.length === 0 ? (
              <p className="text-sm text-slate-500">No active emergency requests.</p>
            ) : (
              data.recentRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 hover:border-slate-300 transition"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-500">
                        {req.requestCode}
                      </span>
                      <BloodGroupBadge group={req.bloodGroup} />
                      <UrgencyBadge urgency={req.urgency} />
                      <RequestStatusBadge status={req.status} />
                    </div>
                    <p className="text-sm font-semibold text-slate-900">
                      {req.facility?.name} • {req.component}
                    </p>
                    <p className="text-xs text-slate-500 flex items-center gap-3">
                      <span>
                        Commitments:{" "}
                        <strong className="text-slate-800">
                          {req.unitsCommitted}/{req.unitsRequired} units
                        </strong>
                      </span>
                      <span>Radius Ring: {req.currentRadiusKm} km</span>
                      <span>Matches Tracked: {req.matches.length}</span>
                    </p>
                  </div>
                  <Link
                    to="/portal"
                    className="shrink-0 rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200 text-center"
                  >
                    Open Tracker
                  </Link>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Users className="h-4 w-4 text-red-600" />
                Community Donor Circles
              </h2>
            </div>
            <div className="space-y-3">
              {data?.communityGroups.map((g) => (
                <div key={g.id} className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-bold text-slate-800">{g.name}</p>
                    <span className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
                      {g._count.members} donors
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{g.description}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950 leading-relaxed">
            <div className="mb-1 flex items-center gap-1.5 font-bold">
              <Hospital className="h-4 w-4 text-amber-700" />
              Clinical Responsibility Notice
            </div>
            {dict.medicalDisclaimer}
          </div>
        </div>
      </section>
    </div>
  );
}
