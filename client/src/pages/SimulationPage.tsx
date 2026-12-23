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
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-8">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
          <FlaskConical className="h-3.5 w-3.5" />
          System Evaluation Harness
        </div>
        <h1 className="font-display mt-3 text-2xl sm:text-3xl font-extrabold text-foreground">
          {dict.simulationTitle}
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground max-w-3xl">
          {dict.simulationSubtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form onSubmit={runSimulation} className="lg:col-span-4 bc-card p-5 space-y-4 h-fit">
          <div>
            <p className="bc-eyebrow mb-2">Quick Scenario Presets</p>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                    scenarioName === p.scenarioName
                      ? "border-indigo-500/40 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400"
                      : "border-border bg-surface-muted/60 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Scenario Name
            </label>
            <input
              type="text"
              value={scenarioName}
              onChange={(e) => setScenarioName(e.target.value)}
              className="bc-input"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Requests
              </label>
              <input
                type="number"
                min={5}
                max={100}
                value={requestCount}
                onChange={(e) => setRequestCount(Number(e.target.value))}
                className="bc-input"
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Donor Pool
              </label>
              <input
                type="number"
                min={20}
                max={500}
                value={donorPoolSize}
                onChange={(e) => setDonorPoolSize(Number(e.target.value))}
                className="bc-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Units / Req
              </label>
              <input
                type="number"
                min={1}
                max={5}
                value={unitsPerRequest}
                onChange={(e) => setUnitsPerRequest(Number(e.target.value))}
                className="bc-input"
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Traffic Mult
              </label>
              <input
                type="number"
                step="0.05"
                min={0.9}
                max={2.5}
                value={trafficMultiplier}
                onChange={(e) => setTrafficMultiplier(Number(e.target.value))}
                className="bc-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Blood Group
              </label>
              <select
                value={targetBloodGroup}
                onChange={(e) => setTargetBloodGroup(e.target.value)}
                className="bc-input"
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
              <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Component
              </label>
              <select
                value={component}
                onChange={(e) => setComponent(e.target.value as BloodComponentCode)}
                className="bc-input"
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
              <div className="flex justify-between text-xs font-semibold text-muted-foreground">
                <span>Donor Acceptance Rate</span>
                <span className="font-mono text-foreground">
                  {Math.round(donorAcceptanceRate * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.15}
                max={0.9}
                step={0.05}
                value={donorAcceptanceRate}
                onChange={(e) => setDonorAcceptanceRate(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-muted-foreground">
                <span>Post-Accept Cancellation</span>
                <span className="font-mono text-foreground">
                  {Math.round(donorCancellationRate * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.35}
                step={0.02}
                value={donorCancellationRate}
                onChange={(e) => setDonorCancellationRate(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-muted-foreground">
                <span>Location Consent Opt-In</span>
                <span className="font-mono text-foreground">
                  {Math.round(locationPermissionRate * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.3}
                max={1}
                step={0.05}
                value={locationPermissionRate}
                onChange={(e) => setLocationPermissionRate(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={running}
            className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 text-sm font-semibold text-white shadow-sm shadow-indigo-500/25 hover:bg-indigo-500 disabled:opacity-60"
          >
            <Play className="h-4 w-4" />
            {running ? "Running Simulation..." : "Execute Emergency Simulation"}
          </button>
        </form>

        <div className="lg:col-span-8 space-y-6">
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {activeMetrics ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div className="bc-card p-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    Matching Success Rate
                  </div>
                  <p className="font-display mt-1.5 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                    {activeMetrics.successfulMatchingRatePct}%
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {activeMetrics.fulfilledRequests}/{activeMetrics.totalRequests} requests met
                  </p>
                </div>

                <div className="bc-card p-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                    <Clock className="h-4 w-4 text-sky-500" />
                    Avg Donor Response
                  </div>
                  <p className="font-display mt-1.5 text-2xl font-extrabold text-foreground">
                    {activeMetrics.donorResponseTimeAvgSec}s
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Commitments in {activeMetrics.timeToObtainCommitmentsAvgSec}s avg
                  </p>
                </div>

                <div className="bc-card p-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                    <Navigation className="h-4 w-4 text-indigo-500" />
                    Avg Travel Distance
                  </div>
                  <p className="font-display mt-1.5 text-2xl font-extrabold text-foreground">
                    {activeMetrics.avgDonorTravelDistanceKm} km
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Traffic-adjusted ETA ~{activeMetrics.avgDonorEtaMinutes} min
                  </p>
                </div>

                <div className="bc-card p-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                    <Gauge className="h-4 w-4 text-teal-500" />
                    Notification Delivery
                  </div>
                  <p className="font-display mt-1.5 text-2xl font-extrabold text-foreground">
                    {activeMetrics.notificationDeliveryRatePct}%
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {activeMetrics.totalNotificationsSent} total alerts sent
                  </p>
                </div>

                <div className="bc-card p-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                    <BellOff className="h-4 w-4 text-amber-500" />
                    Alert Fatigue Reduction
                  </div>
                  <p className="font-display mt-1.5 text-2xl font-extrabold text-amber-600 dark:text-amber-400">
                    -{activeMetrics.notificationReductionPct}%
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    vs {activeMetrics.conventionalBroadcastNotifications} broadcast alerts
                  </p>
                </div>

                <div className="bc-card p-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                    <AlertTriangle className="h-4 w-4 text-rose-500" />
                    Blood Bank Escalations
                  </div>
                  <p className="font-display mt-1.5 text-2xl font-extrabold text-rose-600 dark:text-rose-400">
                    {activeMetrics.escalationRatePct}%
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {activeMetrics.escalatedRequests} escalated requests
                  </p>
                </div>
              </div>

              <div className="bc-card p-5">
                <h2 className="font-display text-base font-bold text-foreground mb-3">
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
                        <span className="col-span-3 font-mono font-semibold text-foreground">
                          Ring {st.stage + 1} (≤ {st.radiusKm} km)
                        </span>
                        <div className="col-span-6 h-2.5 rounded-full bg-surface-muted overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-sky-500"
                            style={{
                              width: `${Math.max(pct, st.requestsResolvedAtStage > 0 ? 4 : 0)}%`,
                            }}
                          />
                        </div>
                        <span className="col-span-3 text-right font-mono text-muted-foreground">
                          {st.requestsResolvedAtStage} resolved • {st.notificationsSentAtStage} alerts
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bc-card p-5">
                <h2 className="font-display text-base font-bold text-foreground mb-3">
                  Sample Simulated Request Traces (First 12)
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border font-mono text-[11px] text-muted-foreground uppercase">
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
                    <tbody className="divide-y divide-border/70">
                      {activeMetrics.traces.slice(0, 12).map((t) => (
                        <tr key={t.index} className="hover:bg-surface-muted/40">
                          <td className="py-2 pr-3 font-mono text-muted-foreground">#{t.index}</td>
                          <td className="py-2 pr-3 font-mono font-bold text-foreground">
                            {formatBloodGroup(t.bloodGroup)}
                          </td>
                          <td className="py-2 pr-3 font-mono">
                            {t.unitsCommitted}/{t.unitsRequired}
                          </td>
                          <td className="py-2 pr-3 font-mono">{t.finalRadiusKm} km</td>
                          <td className="py-2 pr-3 font-mono">{t.notificationsSent}</td>
                          <td className="py-2 pr-3 font-mono">
                            {t.avgDistanceKm > 0
                              ? `${t.avgDistanceKm} km (${t.avgEtaMinutes}m)`
                              : "—"}
                          </td>
                          <td className="py-2 pr-3 font-mono">{t.cancellationsReplaced}</td>
                          <td className="py-2">
                            {t.escalated ? (
                              <span className="rounded bg-rose-500/15 px-2 py-0.5 font-mono font-bold text-rose-700 dark:text-rose-300">
                                ESCALATED
                              </span>
                            ) : (
                              <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono font-bold text-emerald-700 dark:text-emerald-300">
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
            <p className="text-sm text-muted-foreground">Loading simulation runs...</p>
          )}

          {runs.length > 0 && (
            <div className="bc-card p-4">
              <p className="bc-eyebrow mb-2.5">Saved Evaluation Runs</p>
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
                        ? "border-indigo-500/50 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"
                        : "border-border bg-surface-muted/50 text-muted-foreground hover:text-foreground"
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
