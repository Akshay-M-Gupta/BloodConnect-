import { BloodComponentCode, BloodGroupCode } from "./compatibility";

export interface SimulationConfig {
  scenarioName: string;
  requestCount: number;
  donorPoolSize: number;
  unitsPerRequest: number;
  trafficMultiplier: number;
  donorAcceptanceRate: number;
  donorCancellationRate: number;
  locationPermissionRate: number;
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
