import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  BellOff,
  CheckCircle2,
  Clock,
  FlaskConical,
  Gauge,
  Navigation,
  Play,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import {
  ALL_BLOOD_GROUPS,
  ALL_COMPONENTS,
  BloodComponentCode,
  BloodGroupCode,
  formatBloodGroup,
} from "@/lib/compatibility";
import { SimulationMetrics } from "@/lib/simulation";

interface SavedSimulationRun {
  id: string;
  scenarioName: string;
  createdAt: string;
  metrics: SimulationMetrics;
}

const PRESETS = [
  {
    label: "Urban Critical Multi-Unit",
    scenarioName: "Urban Critical Multi-Unit (PRBC)",
    requestCount: 40,
    donorPoolSize: 180,
    unitsPerRequest: 2,
    trafficMultiplier: 1.25,
    donorAcceptanceRate: 0.44,
    donorCancellationRate: 0.07,
    locationPermissionRate: 0.88,
    targetBloodGroup: "MIXED" as const,
    component: "PRBC" as BloodComponentCode,
  },
  {
    label: "Rare O- Peak Congestion",
    scenarioName: "Rare O- Peak Traffic Stress Test",
    requestCount: 25,
    donorPoolSize: 160,
    unitsPerRequest: 2,
    trafficMultiplier: 1.75,
    donorAcceptanceRate: 0.36,
    donorCancellationRate: 0.12,
    locationPermissionRate: 0.82,
    targetBloodGroup: "O_NEG" as BloodGroupCode,
    component: "WHOLE_BLOOD" as BloodComponentCode,
  },
  {
    label: "Low-Density Escalation Test",
    scenarioName: "Low-Density & High-Escalation Scenario",
    requestCount: 20,
    donorPoolSize: 55,
    unitsPerRequest: 3,
    trafficMultiplier: 1.4,
    donorAcceptanceRate: 0.3,
    donorCancellationRate: 0.15,
    locationPermissionRate: 0.65,
    targetBloodGroup: "AB_NEG" as BloodGroupCode,
    component: "PLATELETS" as BloodComponentCode,
  },
];

export function SimulationPage() {
  const { dict } = useApp();
  const [runs, setRuns] = useState<SavedSimulationRun[]>([]);
  const [activeMetrics, setActiveMetrics] = useState<SimulationMetrics | null>(null);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [scenarioName, setScenarioName] = useState(PRESETS[0].scenarioName);
  const [requestCount, setRequestCount] = useState(PRESETS[0].requestCount);
  const [donorPoolSize, setDonorPoolSize] = useState(PRESETS[0].donorPoolSize);
  const [unitsPerRequest, setUnitsPerRequest] = useState(PRESETS[0].unitsPerRequest);
  const [trafficMultiplier, setTrafficMultiplier] = useState(PRESETS[0].trafficMultiplier);
  const [donorAcceptanceRate, setDonorAcceptanceRate] = useState(
    PRESETS[0].donorAcceptanceRate
  );
  const [donorCancellationRate, setDonorCancellationRate] = useState(
    PRESETS[0].donorCancellationRate
  );
  const [locationPermissionRate, setLocationPermissionRate] = useState(
    PRESETS[0].locationPermissionRate
  );
  const [targetBloodGroup, setTargetBloodGroup] = useState<string>("MIXED");
  const [component, setComponent] = useState<BloodComponentCode>("PRBC");

  useEffect(() => {
    fetch("/api/simulation", { credentials: "include", cache: "no-store" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Failed to load simulation runs");
        const list: SavedSimulationRun[] = d.runs ?? [];
        setRuns(list);
        if (list.length > 0) {
          setActiveMetrics(list[0].metrics);
          setActiveRunId(list[0].id);
        }
      })
      .catch((err) => {
        console.error(err);
        setError(err instanceof Error ? err.message : "Failed to load simulations");
      });
  }, []);

  const applyPreset = (p: (typeof PRESETS)[number]) => {
    setScenarioName(p.scenarioName);
    setRequestCount(p.requestCount);
    setDonorPoolSize(p.donorPoolSize);
    setUnitsPerRequest(p.unitsPerRequest);
    setTrafficMultiplier(p.trafficMultiplier);
    setDonorAcceptanceRate(p.donorAcceptanceRate);
    setDonorCancellationRate(p.donorCancellationRate);
    setLocationPermissionRate(p.locationPermissionRate);
    setTargetBloodGroup(p.targetBloodGroup);
    setComponent(p.component);
  };

  const runSimulation = async (e: React.FormEvent) => {
    e.preventDefault();
    setRunning(true);
    setError(null);
    try {
      const res = await fetch("/api/simulation", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenarioName,
          requestCount,
          donorPoolSize,
          unitsPerRequest,
          trafficMultiplier,
          donorAcceptanceRate,
          donorCancellationRate,
          locationPermissionRate,
          targetBloodGroup,
          component,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Simulation failed");
      setActiveMetrics(data.run.metrics);
      setActiveRunId(data.run.id);
      setRuns((prev) => [data.run, ...prev.slice(0, 9)]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Simulation failed");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-3 py-1 text-xs font-bold text-white">
          <FlaskConical className="h-3.5 w-3.5 text-sky-400" />
          System Evaluation Harness
        </div>
        <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-slate-900">
          {dict.simulationTitle}
        </h1>
        <p className="mt-1 text-sm text-slate-600 max-w-3xl">{dict.simulationSubtitle}</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={runSimulation}
          className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4 h-fit"
        >
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Quick Scenario Presets
            </p>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Scenario Name
            </label>
            <input
              type="text"
              value={scenarioName}
              onChange={(e) => setScenarioName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Emergency Requests
              </label>
              <input
                type="number"
                min={5}
                max={100}
                value={requestCount}
                onChange={(e) => setRequestCount(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Donor Pool Size
              </label>
              <input
                type="number"
                min={20}
                max={500}
                value={donorPoolSize}
                onChange={(e) => setDonorPoolSize(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Units / Request
              </label>
              <input
                type="number"
                min={1}
                max={5}
                value={unitsPerRequest}
                onChange={(e) => setUnitsPerRequest(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Traffic Multiplier
              </label>
              <input
                type="number"
                step="0.05"
                min={0.9}
                max={2.5}
                value={trafficMultiplier}
                onChange={(e) => setTrafficMultiplier(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Target Blood Group
              </label>
              <select
                value={targetBloodGroup}
                onChange={(e) => setTargetBloodGroup(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="MIXED">Mixed Realistic</option>
                {ALL_BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {formatBloodGroup(bg)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Component
              </label>
              <select
                value={component}
                onChange={(e) => setComponent(e.target.value as BloodComponentCode)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {ALL_COMPONENTS.map((c) => (
                  <option key={c} value={c}>
                    {c.replace("_", " ")}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-600">
                <span>Donor Acceptance Rate</span>
                <span>{Math.round(donorAcceptanceRate * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.15}
                max={0.9}
                step={0.05}
                value={donorAcceptanceRate}
                onChange={(e) => setDonorAcceptanceRate(Number(e.target.value))}
                className="w-full accent-red-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-600">
                <span>Post-Accept Cancellation Rate</span>
                <span>{Math.round(donorCancellationRate * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.35}
                step={0.02}
                value={donorCancellationRate}
                onChange={(e) => setDonorCancellationRate(Number(e.target.value))}
                className="w-full accent-red-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-600">
                <span>Location Permission Opt-In</span>
                <span>{Math.round(locationPermissionRate * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.3}
                max={1}
                step={0.05}
                value={locationPermissionRate}
                onChange={(e) => setLocationPermissionRate(Number(e.target.value))}
                className="w-full accent-red-600"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={running}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 py-3 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
          >
            <Play className="h-4 w-4" />
            {running ? "Running Simulation..." : "Execute Emergency Simulation"}
          </button>
        </form>

        <div className="lg:col-span-8 space-y-6">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
              {error}
            </div>
          )}
          {activeMetrics ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Matching Success Rate
                  </div>
                  <p className="mt-1.5 text-2xl font-extrabold text-emerald-600">
                    {activeMetrics.successfulMatchingRatePct}%
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {activeMetrics.fulfilledRequests}/{activeMetrics.totalRequests} requests met
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <Clock className="h-4 w-4 text-sky-600" />
                    Avg Donor Response
                  </div>
                  <p className="mt-1.5 text-2xl font-extrabold text-slate-900">
                    {activeMetrics.donorResponseTimeAvgSec}s
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Commitments in {activeMetrics.timeToObtainCommitmentsAvgSec}s avg
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <Navigation className="h-4 w-4 text-indigo-600" />
                    Avg Travel Distance
                  </div>
                  <p className="mt-1.5 text-2xl font-extrabold text-slate-900">
                    {activeMetrics.avgDonorTravelDistanceKm} km
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Traffic-adjusted ETA ~{activeMetrics.avgDonorEtaMinutes} min
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <Gauge className="h-4 w-4 text-teal-600" />
                    Notification Delivery
                  </div>
                  <p className="mt-1.5 text-2xl font-extrabold text-slate-900">
                    {activeMetrics.notificationDeliveryRatePct}%
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {activeMetrics.totalNotificationsSent} total alerts sent
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <BellOff className="h-4 w-4 text-amber-600" />
                    Alert Fatigue Reduction
                  </div>
                  <p className="mt-1.5 text-2xl font-extrabold text-amber-600">
                    -{activeMetrics.notificationReductionPct}%
                  </p>
                  <p className="text-[11px] text-slate-500">
                    vs {activeMetrics.conventionalBroadcastNotifications} broadcast alerts
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <AlertTriangle className="h-4 w-4 text-rose-600" />
                    Blood Bank Escalations
                  </div>
                  <p className="mt-1.5 text-2xl font-extrabold text-rose-600">
                    {activeMetrics.escalationRatePct}%
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {activeMetrics.escalatedRequests} escalated requests
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                <h2 className="text-base font-bold text-slate-900 mb-3">
                  Progressive Radius Resolution Funnel ({activeMetrics.scenarioName})
                </h2>
                <div className="space-y-2.5">
                  {activeMetrics.stageBreakdown.map((st) => {
                    const pct = Math.round(
                      (st.requestsResolvedAtStage / Math.max(1, activeMetrics.totalRequests)) *
                        100
                    );
                    return (
                      <div key={st.stage} className="grid grid-cols-12 items-center gap-3 text-xs">
                        <span className="col-span-3 font-bold text-slate-700">
                          Ring {st.stage + 1} (≤ {st.radiusKm} km)
                        </span>
                        <div className="col-span-6 h-3 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-red-600"
                            style={{
                              width: `${Math.max(pct, st.requestsResolvedAtStage > 0 ? 4 : 0)}%`,
                            }}
                          />
                        </div>
                        <span className="col-span-3 text-right text-slate-600 font-medium">
                          {st.requestsResolvedAtStage} resolved • {st.notificationsSentAtStage} alerts
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                <h2 className="text-base font-bold text-slate-900 mb-3">
                  Sample Simulated Request Traces (First 12)
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 uppercase">
                        <th className="py-2 pr-3">#</th>
                        <th className="py-2 pr-3">Blood Group</th>
                        <th className="py-2 pr-3">Committed</th>
                        <th className="py-2 pr-3">Final Radius</th>
                        <th className="py-2 pr-3">Alerts</th>
                        <th className="py-2 pr-3">Avg Dist / ETA</th>
                        <th className="py-2 pr-3">Replaced</th>
                        <th className="py-2">Outcome</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeMetrics.traces.slice(0, 12).map((t) => (
                        <tr key={t.index}>
                          <td className="py-2 pr-3 font-mono text-slate-500">#{t.index}</td>
                          <td className="py-2 pr-3 font-bold">
                            {formatBloodGroup(t.bloodGroup)}
                          </td>
                          <td className="py-2 pr-3">
                            {t.unitsCommitted}/{t.unitsRequired}
                          </td>
                          <td className="py-2 pr-3">{t.finalRadiusKm} km</td>
                          <td className="py-2 pr-3">{t.notificationsSent}</td>
                          <td className="py-2 pr-3">
                            {t.avgDistanceKm > 0
                              ? `${t.avgDistanceKm} km (${t.avgEtaMinutes}m)`
                              : "—"}
                          </td>
                          <td className="py-2 pr-3">{t.cancellationsReplaced}</td>
                          <td className="py-2">
                            {t.escalated ? (
                              <span className="rounded bg-rose-100 px-2 py-0.5 font-bold text-rose-800">
                                ESCALATED
                              </span>
                            ) : (
                              <span className="rounded bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800">
                                FULFILLED ({t.timeToCommitSec}s)
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500">Loading simulation runs...</p>
          )}

          {runs.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <p className="text-xs font-bold uppercase text-slate-500 mb-2">
                Saved Evaluation Runs
              </p>
              <div className="flex flex-wrap gap-2">
                {runs.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setActiveMetrics(r.metrics);
                      setActiveRunId(r.id);
                    }}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      activeRunId === r.id
                        ? "border-red-500 bg-red-50 text-red-800"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {r.scenarioName} ({r.metrics.successfulMatchingRatePct}%)
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
