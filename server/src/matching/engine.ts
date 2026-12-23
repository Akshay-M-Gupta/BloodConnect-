import {
  BloodComponentCode,
  BloodGroupCode,
  evaluateDonorEligibility,
  isBloodCompatible,
} from "./compatibility.js";
import { estimateTravelTimeMinutes, haversineDistanceKm } from "./geo.js";

export interface MatchableDonor {
  id: string;
  userId: string;
  name: string;
  bloodGroup: BloodGroupCode;
  isAvailable: boolean;
  availabilityStartHour: number;
  availabilityEndHour: number;
  pausedUntil: Date | string | null;
  locationPermissionGranted: boolean;
  latitude: number | null;
  longitude: number | null;
  locationUpdatedAt: Date | string | null;
  age: number;
  gender: string;
  weightKg: number;
  lastDonationDate: Date | string | null;
  totalVerifiedDonations: number;
  reliabilityScore: number;
  medicalSelfCheckOk: boolean;
  area?: string;
}

export interface MatchTarget {
  bloodGroup: BloodGroupCode;
  component: BloodComponentCode;
  latitude: number;
  longitude: number;
  trafficMultiplier: number;
}

export interface RankedDonorCandidate {
  donor: MatchableDonor;
  distanceKm: number;
  estimatedMinutes: number;
  matchScore: number;
  exactBloodMatch: boolean;
  locationFreshnessHours: number;
}

export interface CandidateFilterResult {
  rankedCandidates: RankedDonorCandidate[];
  skippedPermissionDenied: MatchableDonor[];
  skippedUnavailable: MatchableDonor[];
  skippedIneligible: MatchableDonor[];
  skippedOutOfRange: MatchableDonor[];
}

export function isWithinAvailabilityHours(
  startHour: number,
  endHour: number,
  now: Date
): boolean {
  const hour = now.getHours();
  if (startHour === endHour) return true; // 24h availability
  if (startHour < endHour) {
    return hour >= startHour && hour < endHour;
  }
  // Overnight wrap-around (e.g., 20:00 to 08:00)
  return hour >= startHour || hour < endHour;
}

/**
 * Computes composite prioritization score (0..100) using:
 * - Blood compatibility (exact ABO/Rh match bonus)
 * - Geographical proximity & traffic-adjusted ETA
 * - Location freshness
 * - Verified donation history & reliability score
 */
export function computeDonorMatchScore(params: {
  exactBloodMatch: boolean;
  distanceKm: number;
  estimatedMinutes: number;
  reliabilityScore: number;
  totalVerifiedDonations: number;
  locationFreshnessHours: number;
  maxRadiusKm: number;
}): number {
  const bloodPoints = params.exactBloodMatch ? 24 : 13;

  const proximityRatio = Math.max(0, 1 - params.distanceKm / Math.max(1, params.maxRadiusKm));
  const proximityPoints = proximityRatio * 28;

  const etaRatio = Math.max(0, 1 - params.estimatedMinutes / 75);
  const etaPoints = etaRatio * 20;

  const reliabilityPoints = (Math.min(100, Math.max(0, params.reliabilityScore)) / 100) * 16;

  const donationBonus = Math.min(6, params.totalVerifiedDonations * 1.2);

  const freshnessPoints =
    params.locationFreshnessHours <= 2
      ? 6
      : params.locationFreshnessHours <= 12
        ? 4.5
        : params.locationFreshnessHours <= 48
          ? 3
          : 1;

  const total =
    bloodPoints +
    proximityPoints +
    etaPoints +
    reliabilityPoints +
    donationBonus +
    freshnessPoints;

  return Number(Math.min(100, total).toFixed(1));
}

export function rankDonorCandidates(
  target: MatchTarget,
  donors: MatchableDonor[],
  excludedDonorIds: Set<string>,
  radiusKm: number,
  now: Date = new Date()
): CandidateFilterResult {
  const rankedCandidates: RankedDonorCandidate[] = [];
  const skippedPermissionDenied: MatchableDonor[] = [];
  const skippedUnavailable: MatchableDonor[] = [];
  const skippedIneligible: MatchableDonor[] = [];
  const skippedOutOfRange: MatchableDonor[] = [];

  for (const donor of donors) {
    if (excludedDonorIds.has(donor.id)) continue;

    if (!isBloodCompatible(donor.bloodGroup, target.bloodGroup, target.component)) {
      continue;
    }

    const eligibility = evaluateDonorEligibility(donor, now);
    if (!eligibility.eligible) {
      skippedIneligible.push(donor);
      continue;
    }

    const isPaused = donor.pausedUntil ? new Date(donor.pausedUntil) > now : false;
    const withinHours = isWithinAvailabilityHours(
      donor.availabilityStartHour,
      donor.availabilityEndHour,
      now
    );

    if (!donor.isAvailable || isPaused || !withinHours) {
      skippedUnavailable.push(donor);
      continue;
    }

    if (!donor.locationPermissionGranted || donor.latitude === null || donor.longitude === null) {
      skippedPermissionDenied.push(donor);
      continue;
    }

    const distanceKm = haversineDistanceKm(
      target.latitude,
      target.longitude,
      donor.latitude,
      donor.longitude
    );

    if (distanceKm > radiusKm) {
      skippedOutOfRange.push(donor);
      continue;
    }

    const estimatedMinutes = estimateTravelTimeMinutes(distanceKm, target.trafficMultiplier);
    const updatedAt = donor.locationUpdatedAt ? new Date(donor.locationUpdatedAt) : now;
    const locationFreshnessHours = Math.max(
      0,
      (now.getTime() - updatedAt.getTime()) / (1000 * 60 * 60)
    );
    const exactBloodMatch = donor.bloodGroup === target.bloodGroup;

    const matchScore = computeDonorMatchScore({
      exactBloodMatch,
      distanceKm,
      estimatedMinutes,
      reliabilityScore: donor.reliabilityScore,
      totalVerifiedDonations: donor.totalVerifiedDonations,
      locationFreshnessHours,
      maxRadiusKm: radiusKm,
    });

    rankedCandidates.push({
      donor,
      distanceKm,
      estimatedMinutes,
      matchScore,
      exactBloodMatch,
      locationFreshnessHours,
    });
  }

  rankedCandidates.sort((a, b) => b.matchScore - a.matchScore);

  return {
    rankedCandidates,
    skippedPermissionDenied,
    skippedUnavailable,
    skippedIneligible,
    skippedOutOfRange,
  };
}
