import { describe, expect, it } from "vitest";
import {
  evaluateDonorEligibility,
  getCompatibleDonorGroups,
  isBloodCompatible,
} from "../compatibility.js";
import { isWithinAvailabilityHours, MatchableDonor, rankDonorCandidates } from "../engine.js";
import { estimateTravelTimeMinutes, haversineDistanceKm, RADIUS_STAGES_KM } from "../geo.js";
import { runEmergencySimulation } from "../simulation.js";

describe("Blood Group Compatibility & Medical Eligibility", () => {
  it("allows universal O- RBC donation to AB+ and blocks A+ to O-", () => {
    expect(isBloodCompatible("O_NEG", "AB_POS", "PRBC")).toBe(true);
    expect(isBloodCompatible("A_POS", "O_NEG", "WHOLE_BLOOD")).toBe(false);
    expect(getCompatibleDonorGroups("O_NEG", "WHOLE_BLOOD")).toEqual(["O_NEG"]);
  });

  it("handles reverse ABO compatibility for Plasma", () => {
    expect(isBloodCompatible("AB_POS", "O_NEG", "PLASMA")).toBe(true);
    expect(isBloodCompatible("O_NEG", "AB_POS", "PLASMA")).toBe(false);
  });

  it("enforces 90-day male and 120-day female donation intervals", () => {
    const now = new Date("2026-12-14T12:00:00Z");
    const recentMale = evaluateDonorEligibility(
      {
        age: 28,
        gender: "M",
        weightKg: 70,
        lastDonationDate: new Date("2026-10-15T12:00:00Z"), // 60 days ago
        medicalSelfCheckOk: true,
      },
      now
    );
    expect(recentMale.eligible).toBe(false);
    expect(recentMale.daysRemaining).toBe(30);

    const eligibleMale = evaluateDonorEligibility(
      {
        age: 28,
        gender: "M",
        weightKg: 70,
        lastDonationDate: new Date("2026-08-15T12:00:00Z"), // 121 days ago
        medicalSelfCheckOk: true,
      },
      now
    );
    expect(eligibleMale.eligible).toBe(true);
  });
});

describe("Geospatial, Permissions & Progressive Prioritization", () => {
  const now = new Date("2026-12-14T14:00:00Z");
  const baseDonor: MatchableDonor = {
    id: "d1",
    userId: "u1",
    name: "Nearby Exact",
    bloodGroup: "O_POS",
    isAvailable: true,
    availabilityStartHour: 0,
    availabilityEndHour: 0,
    pausedUntil: null,
    locationPermissionGranted: true,
    latitude: 23.03,
    longitude: 72.57,
    locationUpdatedAt: now,
    age: 26,
    gender: "M",
    weightKg: 68,
    lastDonationDate: null,
    totalVerifiedDonations: 5,
    reliabilityScore: 95,
    medicalSelfCheckOk: true,
  };

  it("skips donors who denied location permission without tracking them", () => {
    const deniedDonor: MatchableDonor = {
      ...baseDonor,
      id: "d-denied",
      locationPermissionGranted: false,
      latitude: null,
      longitude: null,
    };

    const res = rankDonorCandidates(
      {
        bloodGroup: "O_POS",
        component: "PRBC",
        latitude: 23.0217,
        longitude: 72.57,
        trafficMultiplier: 1.2,
      },
      [baseDonor, deniedDonor],
      new Set(),
      RADIUS_STAGES_KM[0],
      now
    );

    expect(res.rankedCandidates).toHaveLength(1);
    expect(res.rankedCandidates[0].donor.id).toBe("d1");
    expect(res.skippedPermissionDenied).toHaveLength(1);
    expect(res.skippedPermissionDenied[0].id).toBe("d-denied");
  });

  it("prioritizes closer exact-match donors over farther compatible donors", () => {
    const farCompatible: MatchableDonor = {
      ...baseDonor,
      id: "d-far",
      bloodGroup: "O_NEG",
      latitude: 23.06, // ~4.2km away
      longitude: 72.57,
      totalVerifiedDonations: 1,
      reliabilityScore: 80,
    };

    const res = rankDonorCandidates(
      {
        bloodGroup: "O_POS",
        component: "WHOLE_BLOOD",
        latitude: 23.0217,
        longitude: 72.57,
        trafficMultiplier: 1.25,
      },
      [farCompatible, baseDonor],
      new Set(),
      5,
      now
    );

    expect(res.rankedCandidates).toHaveLength(2);
    expect(res.rankedCandidates[0].donor.id).toBe("d1");
    expect(res.rankedCandidates[0].matchScore).toBeGreaterThan(
      res.rankedCandidates[1].matchScore
    );
  });

  it("handles overnight availability hours accurately", () => {
    const midnight = new Date(2026, 11, 14, 23, 30);
    const noon = new Date(2026, 11, 14, 12, 0);
    expect(isWithinAvailabilityHours(20, 8, midnight)).toBe(true);
    expect(isWithinAvailabilityHours(20, 8, noon)).toBe(false);
  });

  it("calculates traffic-adjusted ETA higher during heavy congestion", () => {
    const dist = haversineDistanceKm(23.0217, 72.57, 23.0525, 72.6025);
    const clearEta = estimateTravelTimeMinutes(dist, 1.0);
    const congestedEta = estimateTravelTimeMinutes(dist, 1.8);
    expect(congestedEta).toBeGreaterThan(clearEta);
  });
});

describe("Emergency Simulation Evaluation Engine", () => {
  it("reduces unnecessary notifications compared to conventional broadcast", () => {
    const metrics = runEmergencySimulation({
      scenarioName: "Test Urban Simulation",
      requestCount: 20,
      donorPoolSize: 160,
      unitsPerRequest: 2,
      trafficMultiplier: 1.25,
      donorAcceptanceRate: 0.45,
      donorCancellationRate: 0.05,
      locationPermissionRate: 0.9,
      targetBloodGroup: "MIXED",
      component: "PRBC",
      seed: 42,
    });

    expect(metrics.totalRequests).toBe(20);
    expect(metrics.successfulMatchingRatePct).toBeGreaterThan(50);
    expect(metrics.totalNotificationsSent).toBeLessThan(
      metrics.conventionalBroadcastNotifications
    );
    expect(metrics.notificationReductionPct).toBeGreaterThan(0);
    expect(metrics.stageBreakdown).toHaveLength(RADIUS_STAGES_KM.length);
  });
});
