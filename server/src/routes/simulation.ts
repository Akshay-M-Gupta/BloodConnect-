import { Router } from "express";
import { SimulationRunModel } from "../models/index.js";
import { getCurrentUserFromRequest } from "../utils/auth.js";
import { recordAuditLog } from "../utils/audit.js";
import { runEmergencySimulation, SimulationConfig } from "../matching/simulation.js";

const router = Router();

router.get("/", async (_req, res) => {
  const runs = await SimulationRunModel.find({}).sort({ createdAt: -1 }).limit(12);
  res.json({
    runs: runs.map((r) => ({
      id: String(r._id),
      scenarioName: r.scenarioName,
      createdAt: r.createdAt,
      config: JSON.parse(r.configJson),
      metrics: JSON.parse(r.metricsJson),
    })),
  });
});

router.post("/", async (req, res) => {
  try {
    const user = await getCurrentUserFromRequest(req);
    const body = req.body;

    const finiteOr = (val: unknown, fallback: number) => {
      const n = Number(val);
      return Number.isFinite(n) ? n : fallback;
    };

    const config: SimulationConfig = {
      scenarioName: String(body.scenarioName || "Custom Emergency Simulation"),
      requestCount: Math.min(100, Math.max(5, Math.round(finiteOr(body.requestCount, 30)))),
      donorPoolSize: Math.min(500, Math.max(20, Math.round(finiteOr(body.donorPoolSize, 160)))),
      unitsPerRequest: Math.min(5, Math.max(1, Math.round(finiteOr(body.unitsPerRequest, 2)))),
      trafficMultiplier: Math.min(2.5, Math.max(0.9, finiteOr(body.trafficMultiplier, 1.25))),
      donorAcceptanceRate: Math.min(0.95, Math.max(0.1, finiteOr(body.donorAcceptanceRate, 0.42))),
      donorCancellationRate: Math.min(0.4, Math.max(0, finiteOr(body.donorCancellationRate, 0.08))),
      locationPermissionRate: Math.min(1, Math.max(0.2, finiteOr(body.locationPermissionRate, 0.85))),
      targetBloodGroup: body.targetBloodGroup || "MIXED",
      component: body.component || "PRBC",
      seed: Math.round(finiteOr(body.seed, Date.now() % 100000)),
    };

    const metrics = runEmergencySimulation(config);

    const saved = await SimulationRunModel.create({
      scenarioName: config.scenarioName,
      configJson: JSON.stringify(config),
      metricsJson: JSON.stringify(metrics),
    });

    await recordAuditLog({
      actorUserId: user?.id ?? null,
      action: "SIMULATION_RUN_EXECUTED",
      targetType: "SimulationRun",
      targetId: String(saved._id),
      details: {
        scenarioName: config.scenarioName,
        successfulMatchingRatePct: metrics.successfulMatchingRatePct,
        escalationRatePct: metrics.escalationRatePct,
      },
    });

    res.json({
      run: {
        id: String(saved._id),
        scenarioName: saved.scenarioName,
        createdAt: saved.createdAt,
        config,
        metrics,
      },
    });
  } catch (err) {
    console.error("Simulation error:", err);
    res.status(500).json({ error: "Simulation failed" });
  }
});

export default router;
