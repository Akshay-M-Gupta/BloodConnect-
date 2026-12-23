import {
  ALL_BLOOD_GROUPS,
  BloodComponentCode,
  BloodGroupCode,
} from "./compatibility.js";
import { rankDonorCandidates, MatchableDonor } from "./engine.js";
import { getRadiusForStage, RADIUS_STAGES_KM } from "./geo.js";

export interface SimulationConfig {
  scenarioName: string;
  requestCount: number;
  donorPoolSize: number;
  unitsPerRequest: number;
  trafficMultiplier: number;
  donorAcceptanceRate: number; // 0..1
  donorCancellationRate: number; // 0..1
  locationPermissionRate: number; // 0..1
  targetBloodGroup?: BloodGroupCode | "MIXED";
  component: BloodComponentCode;
  seed?: number;
}

export interface StageMetric {
  stage: number;
  radiusKm: number;
  requestsResolvedAtStage: number;
  notificationsSentAtStage: number;
}

export interface SimulatedRequestTrace {
  index: number;
  bloodGroup: BloodGroupCode;
  unitsRequired: number;
  unitsCommitted: number;
  finalStage: number;
  finalRadiusKm: number;
  notificationsSent: number;
  avgDistanceKm: number;
  avgEtaMinutes: number;
  timeToCommitSec: number;
  escalated: boolean;
  cancellationsReplaced: number;
}

export interface SimulationMetrics {
  scenarioName: string;
  totalRequests: number;
  fulfilledRequests: number;
  escalatedRequests: number;
  successfulMatchingRatePct: number;
  escalationRatePct: number;
  notificationDeliveryRatePct: number;
  donorResponseTimeAvgSec: number;
  timeToObtainCommitmentsAvgSec: number;
  avgDonorTravelDistanceKm: number;
  avgDonorEtaMinutes: number;
  totalNotificationsSent: number;
  conventionalBroadcastNotifications: number;
  notificationReductionPct: number;
  stageBreakdown: StageMetric[];
  traces: SimulatedRequestTrace[];
}

// Deterministic Mulberry32 PRNG for reproducible simulation evaluation
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateSyntheticDonors(
  count: number,
  centerLat: number,
  centerLon: number,
  locationPermissionRate: number,
  rng: () => number,
  now: Date
): MatchableDonor[] {
  // Approximate Indian urban ABO distribution
  const weightedGroups: BloodGroupCode[] = [
    "O_POS", "O_POS", "O_POS",
    "B_POS", "B_POS", "B_POS",
    "A_POS", "A_POS",
    "AB_POS",
    "O_NEG",
    "B_NEG",
    "A_NEG",
    "AB_NEG",
  ];

  const donors: MatchableDonor[] = [];
  for (let i = 0; i < count; i++) {
    // Spread donors within ~0.5 km to ~26 km around city center
    const angle = rng() * Math.PI * 2;
    const radialKm = Math.pow(rng(), 0.72) * 26;
    const dLat = (radialKm * Math.cos(angle)) / 111;
    const dLon = (radialKm * Math.sin(angle)) / (111 * Math.cos((centerLat * Math.PI) / 180));

    const bloodGroup = weightedGroups[Math.floor(rng() * weightedGroups.length)];
    const hasPermission = rng() <= locationPermissionRate;
    const isAvailable = rng() <= 0.84;
    const freshnessHours = rng() * 20;

    donors.push({
      id: `sim-donor-${i}`,
      userId: `sim-user-${i}`,
      name: `Sim Donor ${i + 1}`,
      bloodGroup,
      isAvailable,
      availabilityStartHour: 0,
      availabilityEndHour: 0, // 24h for simulation pool
      pausedUntil: null,
      locationPermissionGranted: hasPermission,
      latitude: hasPermission ? centerLat + dLat : null,
      longitude: hasPermission ? centerLon + dLon : null,
      locationUpdatedAt: new Date(now.getTime() - freshnessHours * 3600 * 1000),
      age: 20 + Math.floor(rng() * 35),
      gender: rng() > 0.35 ? "M" : "F",
      weightKg: 54 + Math.floor(rng() * 30),
      lastDonationDate:
        rng() > 0.25
          ? new Date(now.getTime() - (130 + Math.floor(rng() * 200)) * 86400 * 1000)
          : new Date(now.getTime() - 40 * 86400 * 1000), // 25% in cooldown
      totalVerifiedDonations: Math.floor(rng() * 12),
      reliabilityScore: 65 + Math.floor(rng() * 35),
      medicalSelfCheckOk: rng() > 0.05,
    });
  }
  return donors;
}

export function runEmergencySimulation(config: SimulationConfig): SimulationMetrics {
  const now = new Date();
  const rng = createRng(config.seed ?? 20261214);
  const centerLat = 23.0225; // Ahmedabad center
  const centerLon = 72.5714;

  const donors = generateSyntheticDonors(
    config.donorPoolSize,
    centerLat,
    centerLon,
    config.locationPermissionRate,
    rng,
    now
  );

  const stageMetrics: StageMetric[] = RADIUS_STAGES_KM.map((radiusKm, stage) => ({
    stage,
    radiusKm,
    requestsResolvedAtStage: 0,
    notificationsSentAtStage: 0,
  }));

  const traces: SimulatedRequestTrace[] = [];
  let fulfilledRequests = 0;
  let escalatedRequests = 0;
  let totalNotificationsSent = 0;
  let deliveredNotifications = 0;
  let conventionalBroadcastNotifications = 0;

  const responseTimesSec: number[] = [];
  const commitmentTimesSec: number[] = [];
  const acceptedDistancesKm: number[] = [];
  const acceptedEtasMin: number[] = [];

  for (let reqIdx = 0; reqIdx < config.requestCount; reqIdx++) {
    const hospitalLat = centerLat + (rng() - 0.5) * 0.08;
    const hospitalLon = centerLon + (rng() - 0.5) * 0.08;
    const bloodGroup: BloodGroupCode =
      config.targetBloodGroup && config.targetBloodGroup !== "MIXED"
        ? config.targetBloodGroup
        : ALL_BLOOD_GROUPS[Math.floor(rng() * ALL_BLOOD_GROUPS.length)];

    // Baseline conventional broadcast: count all compatible donors within 30km notified at once
    const baselineAll = rankDonorCandidates(
      {
        bloodGroup,
        component: config.component,
        latitude: hospitalLat,
        longitude: hospitalLon,
        trafficMultiplier: config.trafficMultiplier,
      },
      donors,
      new Set(),
      30,
      now
    );
    conventionalBroadcastNotifications += Math.max(
      baselineAll.rankedCandidates.length,
      Math.round(config.donorPoolSize * 0.25)
    );

    const notifiedIds = new Set<string>();
    let unitsCommitted = 0;
    let notificationsSent = 0;
    let cancellationsReplaced = 0;
    let elapsedSec = 0;
    let finalStage = 0;
    const reqDistances: number[] = [];
    const reqEtas: number[] = [];

    for (let stage = 0; stage < RADIUS_STAGES_KM.length; stage++) {
      finalStage = stage;
      const radiusKm = getRadiusForStage(stage);
      const { rankedCandidates } = rankDonorCandidates(
        {
          bloodGroup,
          component: config.component,
          latitude: hospitalLat,
          longitude: hospitalLon,
          trafficMultiplier: config.trafficMultiplier,
        },
        donors,
        notifiedIds,
        radiusKm,
        now
      );

      // Invite in batches proportional to remaining units needed (3x over-invite buffer)
      const neededNow = config.unitsPerRequest - unitsCommitted;
      const batchSize = Math.min(rankedCandidates.length, Math.max(3, neededNow * 3));
      const batch = rankedCandidates.slice(0, batchSize);

      for (const candidate of batch) {
        notifiedIds.add(candidate.donor.id);
        notificationsSent++;
        totalNotificationsSent++;
        stageMetrics[stage].notificationsSentAtStage++;

        // 96.5% notification delivery reliability
        const delivered = rng() <= 0.965;
        if (delivered) {
          deliveredNotifications++;
        } else {
          continue;
        }

        const respTime = Math.round(18 + rng() * 95);
        responseTimesSec.push(respTime);

        if (rng() <= config.donorAcceptanceRate) {
          // Check post-acceptance cancellation risk
          if (rng() <= config.donorCancellationRate) {
            cancellationsReplaced++;
            continue;
          }
          unitsCommitted++;
          reqDistances.push(candidate.distanceKm);
          reqEtas.push(candidate.estimatedMinutes);
          acceptedDistancesKm.push(candidate.distanceKm);
          acceptedEtasMin.push(candidate.estimatedMinutes);

          if (unitsCommitted >= config.unitsPerRequest) {
            break;
          }
        }
      }

      if (unitsCommitted >= config.unitsPerRequest) {
        elapsedSec += Math.round(35 + rng() * 70);
        stageMetrics[stage].requestsResolvedAtStage++;
        break;
      }

      // Wait response timeout before expanding to next radius ring
      elapsedSec += 120;
    }

    const escalated = unitsCommitted < config.unitsPerRequest;
    if (escalated) {
      escalatedRequests++;
    } else {
      fulfilledRequests++;
      commitmentTimesSec.push(elapsedSec);
    }

    const avgDist =
      reqDistances.length > 0
        ? Number((reqDistances.reduce((a, b) => a + b, 0) / reqDistances.length).toFixed(2))
        : 0;
    const avgEta =
      reqEtas.length > 0
        ? Math.round(reqEtas.reduce((a, b) => a + b, 0) / reqEtas.length)
        : 0;

    traces.push({
      index: reqIdx + 1,
      bloodGroup,
      unitsRequired: config.unitsPerRequest,
      unitsCommitted,
      finalStage,
      finalRadiusKm: getRadiusForStage(finalStage),
      notificationsSent,
      avgDistanceKm: avgDist,
      avgEtaMinutes: avgEta,
      timeToCommitSec: elapsedSec,
      escalated,
      cancellationsReplaced,
    });
  }

  const avg = (arr: number[]) =>
    arr.length > 0 ? arr.reduce((sum, v) => sum + v, 0) / arr.length : 0;

  const notificationReductionPct =
    conventionalBroadcastNotifications > 0
      ? Number(
          Math.max(
            0,
            ((conventionalBroadcastNotifications - totalNotificationsSent) /
              conventionalBroadcastNotifications) *
              100
          ).toFixed(1)
        )
      : 0;

  return {
    scenarioName: config.scenarioName,
    totalRequests: config.requestCount,
    fulfilledRequests,
    escalatedRequests,
    successfulMatchingRatePct: Number(
      ((fulfilledRequests / Math.max(1, config.requestCount)) * 100).toFixed(1)
    ),
    escalationRatePct: Number(
      ((escalatedRequests / Math.max(1, config.requestCount)) * 100).toFixed(1)
    ),
    notificationDeliveryRatePct: Number(
      ((deliveredNotifications / Math.max(1, totalNotificationsSent)) * 100).toFixed(1)
    ),
    donorResponseTimeAvgSec: Math.round(avg(responseTimesSec)),
    timeToObtainCommitmentsAvgSec: Math.round(avg(commitmentTimesSec)),
    avgDonorTravelDistanceKm: Number(avg(acceptedDistancesKm).toFixed(2)),
    avgDonorEtaMinutes: Math.round(avg(acceptedEtasMin)),
    totalNotificationsSent,
    conventionalBroadcastNotifications,
    notificationReductionPct,
    stageBreakdown: stageMetrics,
    traces,
  };
}
