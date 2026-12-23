export type BloodGroupCode =
  | "A_POS"
  | "A_NEG"
  | "B_POS"
  | "B_NEG"
  | "AB_POS"
  | "AB_NEG"
  | "O_POS"
  | "O_NEG";

export type BloodComponentCode = "WHOLE_BLOOD" | "PRBC" | "PLATELETS" | "PLASMA";

export const ALL_BLOOD_GROUPS: BloodGroupCode[] = [
  "A_POS",
  "A_NEG",
  "B_POS",
  "B_NEG",
  "AB_POS",
  "AB_NEG",
  "O_POS",
  "O_NEG",
];

export const ALL_COMPONENTS: BloodComponentCode[] = [
  "WHOLE_BLOOD",
  "PRBC",
  "PLATELETS",
  "PLASMA",
];

const BLOOD_GROUP_LABELS: Record<BloodGroupCode, string> = {
  A_POS: "A+",
  A_NEG: "A-",
  B_POS: "B+",
  B_NEG: "B-",
  AB_POS: "AB+",
  AB_NEG: "AB-",
  O_POS: "O+",
  O_NEG: "O-",
};

export function formatBloodGroup(group: BloodGroupCode): string {
  return BLOOD_GROUP_LABELS[group] ?? group;
}

export function isRareBloodGroup(group: BloodGroupCode): boolean {
  return group === "AB_NEG" || group === "O_NEG" || group === "B_NEG" || group === "A_NEG";
}

// Red cell / whole blood compatibility: donor -> compatible recipient groups
const RBC_DONOR_MATRIX: Record<BloodGroupCode, BloodGroupCode[]> = {
  O_NEG: ["O_NEG"],
  O_POS: ["O_POS", "O_NEG"],
  A_NEG: ["A_NEG", "O_NEG"],
  A_POS: ["A_POS", "A_NEG", "O_POS", "O_NEG"],
  B_NEG: ["B_NEG", "O_NEG"],
  B_POS: ["B_POS", "B_NEG", "O_POS", "O_NEG"],
  AB_NEG: ["AB_NEG", "A_NEG", "B_NEG", "O_NEG"],
  AB_POS: ["AB_POS", "AB_NEG", "A_POS", "A_NEG", "B_POS", "B_NEG", "O_POS", "O_NEG"],
};

// Plasma compatibility is reverse ABO (AB plasma has no anti-A/anti-B antibodies)
const PLASMA_DONOR_MATRIX: Record<BloodGroupCode, BloodGroupCode[]> = {
  O_NEG: ["O_NEG", "O_POS", "A_NEG", "A_POS", "B_NEG", "B_POS", "AB_NEG", "AB_POS"],
  O_POS: ["O_POS", "O_NEG", "A_POS", "A_NEG", "B_POS", "B_NEG", "AB_POS", "AB_NEG"],
  A_NEG: ["A_NEG", "A_POS", "AB_NEG", "AB_POS"],
  A_POS: ["A_POS", "A_NEG", "AB_POS", "AB_NEG"],
  B_NEG: ["B_NEG", "B_POS", "AB_NEG", "AB_POS"],
  B_POS: ["B_POS", "B_NEG", "AB_POS", "AB_NEG"],
  AB_NEG: ["AB_NEG", "AB_POS"],
  AB_POS: ["AB_POS", "AB_NEG"],
};

/**
 * Returns compatible donor blood groups ordered by clinical preference (exact match first).
 */
export function getCompatibleDonorGroups(
  recipientGroup: BloodGroupCode,
  component: BloodComponentCode = "WHOLE_BLOOD"
): BloodGroupCode[] {
  if (component === "PLASMA") {
    return PLASMA_DONOR_MATRIX[recipientGroup];
  }
  return RBC_DONOR_MATRIX[recipientGroup];
}

export function isBloodCompatible(
  donorGroup: BloodGroupCode,
  recipientGroup: BloodGroupCode,
  component: BloodComponentCode = "WHOLE_BLOOD"
): boolean {
  return getCompatibleDonorGroups(recipientGroup, component).includes(donorGroup);
}

export interface EligibilityInput {
  age: number;
  gender: string;
  weightKg: number;
  lastDonationDate: Date | string | null;
  medicalSelfCheckOk: boolean;
}

export interface EligibilityResult {
  eligible: boolean;
  reason: string | null;
  daysSinceLastDonation: number | null;
  requiredGapDays: number;
  nextEligibleDate: Date | null;
  daysRemaining: number;
}

/**
 * Evaluates baseline donor eligibility guidelines (90 days gap for males, 120 days for females,
 * age 18-65, weight >= 50kg). Clinical compatibility and final screening remain with licensed staff.
 */
export function evaluateDonorEligibility(
  donor: EligibilityInput,
  now: Date = new Date()
): EligibilityResult {
  const requiredGapDays = donor.gender === "F" ? 120 : 90;

  if (!donor.medicalSelfCheckOk) {
    return {
      eligible: false,
      reason: "Medical self-check declaration pending or deferred",
      daysSinceLastDonation: null,
      requiredGapDays,
      nextEligibleDate: null,
      daysRemaining: 0,
    };
  }

  if (donor.age < 18 || donor.age > 65) {
    return {
      eligible: false,
      reason: "Donor age must be between 18 and 65 years",
      daysSinceLastDonation: null,
      requiredGapDays,
      nextEligibleDate: null,
      daysRemaining: 0,
    };
  }

  if (donor.weightKg < 50) {
    return {
      eligible: false,
      reason: "Minimum donor weight is 50 kg",
      daysSinceLastDonation: null,
      requiredGapDays,
      nextEligibleDate: null,
      daysRemaining: 0,
    };
  }

  if (!donor.lastDonationDate) {
    return {
      eligible: true,
      reason: null,
      daysSinceLastDonation: null,
      requiredGapDays,
      nextEligibleDate: now,
      daysRemaining: 0,
    };
  }

  const lastDate =
    typeof donor.lastDonationDate === "string"
      ? new Date(donor.lastDonationDate)
      : donor.lastDonationDate;

  const msPerDay = 1000 * 60 * 60 * 24;
  const daysSince = Math.floor((now.getTime() - lastDate.getTime()) / msPerDay);
  const nextEligibleDate = new Date(lastDate.getTime() + requiredGapDays * msPerDay);
  const daysRemaining = Math.max(0, requiredGapDays - daysSince);

  if (daysSince < requiredGapDays) {
    return {
      eligible: false,
      reason: `Minimum ${requiredGapDays}-day inter-donation interval not yet completed (${daysRemaining} days remaining)`,
      daysSinceLastDonation: daysSince,
      requiredGapDays,
      nextEligibleDate,
      daysRemaining,
    };
  }

  return {
    eligible: true,
    reason: null,
    daysSinceLastDonation: daysSince,
    requiredGapDays,
    nextEligibleDate,
    daysRemaining: 0,
  };
}
