import mongoose, { Schema, Types } from "mongoose";

export const USER_ROLES = ["PATIENT", "DONOR", "HOSPITAL", "BLOOD_BANK", "ADMIN"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const BLOOD_GROUPS = [
  "A_POS",
  "A_NEG",
  "B_POS",
  "B_NEG",
  "AB_POS",
  "AB_NEG",
  "O_POS",
  "O_NEG",
] as const;

export const BLOOD_COMPONENTS = ["WHOLE_BLOOD", "PRBC", "PLATELETS", "PLASMA"] as const;
export const VERIFICATION_STATUSES = ["PENDING", "VERIFIED", "REJECTED"] as const;
export const FACILITY_TYPES = ["HOSPITAL", "BLOOD_BANK"] as const;
export const URGENCY_LEVELS = ["CRITICAL", "HIGH", "MODERATE"] as const;
export const REQUEST_STATUSES = [
  "PENDING_VERIFICATION",
  "SEARCHING_DONORS",
  "PARTIALLY_FULFILLED",
  "AWAITING_ADDITIONAL_DONORS",
  "IN_PROGRESS",
  "FULFILLED",
  "CANCELLED",
  "ESCALATED",
] as const;
export const MATCH_STATUSES = [
  "NOTIFIED",
  "ACCEPTED",
  "PREPARING",
  "TRAVELLING",
  "ARRIVED",
  "COMPLETED",
  "DECLINED",
  "SKIPPED_LOCATION_DENIED",
  "TIMED_OUT",
  "CANCELLED",
] as const;

const baseOptions = {
  timestamps: true,
  toJSON: {
    virtuals: true,
    versionKey: false,
    transform: (_doc: unknown, ret: Record<string, unknown>) => {
      if (ret._id) {
        ret.id = String(ret._id);
        delete ret._id;
      }
      return ret;
    },
  },
};

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true, unique: true, trim: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    role: { type: String, enum: USER_ROLES, required: true },
    language: { type: String, default: "en" },
    mobileVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  baseOptions
);

const communityGroupSchema = new Schema(
  {
    name: { type: String, required: true, unique: true },
    category: { type: String, required: true },
    city: { type: String, required: true },
    description: { type: String, required: true },
  },
  baseOptions
);

const donorProfileSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    bloodGroup: { type: String, enum: BLOOD_GROUPS, required: true },
    isAvailable: { type: Boolean, default: true },
    availabilityStartHour: { type: Number, default: 7 },
    availabilityEndHour: { type: Number, default: 23 },
    pausedUntil: { type: Date, default: null },
    locationPermissionGranted: { type: Boolean, default: true },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    locationUpdatedAt: { type: Date, default: null },
    city: { type: String, default: "Ahmedabad" },
    area: { type: String, default: "Navrangpura" },
    age: { type: Number, default: 27 },
    gender: { type: String, default: "M" },
    weightKg: { type: Number, default: 68 },
    lastDonationDate: { type: Date, default: null },
    totalVerifiedDonations: { type: Number, default: 0 },
    reliabilityScore: { type: Number, default: 92 },
    medicalSelfCheckOk: { type: Boolean, default: true },
    rareDonorOptIn: { type: Boolean, default: false },
    communityGroupId: { type: Schema.Types.ObjectId, ref: "CommunityGroup", default: null },
  },
  baseOptions
);

const facilitySchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    name: { type: String, required: true },
    facilityType: { type: String, enum: FACILITY_TYPES, required: true },
    registrationNumber: { type: String, required: true, unique: true },
    verificationStatus: { type: String, enum: VERIFICATION_STATUSES, default: "PENDING" },
    verifiedAt: { type: Date, default: null },
    address: { type: String, required: true },
    city: { type: String, default: "Ahmedabad" },
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
    phone: { type: String, required: true },
    emergencyHotline: { type: String, required: true },
  },
  baseOptions
);

const bloodInventorySchema = new Schema(
  {
    facilityId: { type: Schema.Types.ObjectId, ref: "Facility", required: true },
    bloodGroup: { type: String, enum: BLOOD_GROUPS, required: true },
    component: { type: String, enum: BLOOD_COMPONENTS, required: true },
    unitsAvailable: { type: Number, default: 0 },
    reservedUnits: { type: Number, default: 0 },
    lastUpdatedAt: { type: Date, default: () => new Date() },
  },
  baseOptions
);
bloodInventorySchema.index({ facilityId: 1, bloodGroup: 1, component: 1 }, { unique: true });

const bloodRequestSchema = new Schema(
  {
    requestCode: { type: String, required: true, unique: true },
    requesterId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    facilityId: { type: Schema.Types.ObjectId, ref: "Facility", required: true },
    patientName: { type: String, required: true },
    patientAge: { type: Number, required: true },
    bloodGroup: { type: String, enum: BLOOD_GROUPS, required: true },
    component: { type: String, enum: BLOOD_COMPONENTS, default: "WHOLE_BLOOD" },
    unitsRequired: { type: Number, required: true },
    unitsCommitted: { type: Number, default: 0 },
    urgency: { type: String, enum: URGENCY_LEVELS, default: "HIGH" },
    isRareGroup: { type: Boolean, default: false },
    medicalDocNote: { type: String, required: true },
    medicalDocRef: { type: String, default: null },
    duplicateWarning: { type: Boolean, default: false },
    fraudFlagged: { type: Boolean, default: false },
    fraudReason: { type: String, default: null },
    status: { type: String, enum: REQUEST_STATUSES, default: "PENDING_VERIFICATION" },
    currentRadiusStage: { type: Number, default: 0 },
    currentRadiusKm: { type: Number, default: 2.5 },
    responseTimeoutSec: { type: Number, default: 180 },
    trafficMultiplier: { type: Number, default: 1.2 },
    verifiedById: { type: Schema.Types.ObjectId, ref: "User", default: null },
    verifiedAt: { type: Date, default: null },
    escalatedAt: { type: Date, default: null },
    escalationReason: { type: String, default: null },
    fulfilledAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
  },
  baseOptions
);

const donorMatchSchema = new Schema(
  {
    requestId: { type: Schema.Types.ObjectId, ref: "BloodRequest", required: true },
    donorId: { type: Schema.Types.ObjectId, ref: "DonorProfile", required: true },
    radiusStage: { type: Number, required: true },
    distanceKm: { type: Number, required: true },
    estimatedMinutes: { type: Number, required: true },
    matchScore: { type: Number, required: true },
    status: { type: String, enum: MATCH_STATUSES, default: "NOTIFIED" },
    retryCount: { type: Number, default: 0 },
    maxRetries: { type: Number, default: 2 },
    notifiedAt: { type: Date, default: () => new Date() },
    expiresAt: { type: Date, default: null },
    respondedAt: { type: Date, default: null },
    arrivedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    notes: { type: String, default: null },
  },
  baseOptions
);
donorMatchSchema.index({ requestId: 1, donorId: 1 }, { unique: true });

const notificationLogSchema = new Schema(
  {
    requestId: { type: Schema.Types.ObjectId, ref: "BloodRequest", default: null },
    recipientUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    channel: { type: String, required: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    deliveryStatus: { type: String, default: "DELIVERED" },
    radiusKm: { type: Number, default: null },
  },
  baseOptions
);

const donationHistorySchema = new Schema(
  {
    donorId: { type: Schema.Types.ObjectId, ref: "DonorProfile", required: true },
    facilityId: { type: Schema.Types.ObjectId, ref: "Facility", required: true },
    requestId: { type: Schema.Types.ObjectId, ref: "BloodRequest", default: null },
    bloodGroup: { type: String, enum: BLOOD_GROUPS, required: true },
    component: { type: String, enum: BLOOD_COMPONENTS, default: "WHOLE_BLOOD" },
    unitsDonated: { type: Number, default: 1 },
    donatedAt: { type: Date, default: () => new Date() },
    verifiedByHospital: { type: Boolean, default: true },
  },
  baseOptions
);

const fraudReportSchema = new Schema(
  {
    requestId: { type: Schema.Types.ObjectId, ref: "BloodRequest", required: true },
    reporterId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    reason: { type: String, required: true },
    status: { type: String, default: "OPEN" },
    adminNotes: { type: String, default: null },
  },
  baseOptions
);

const auditLogSchema = new Schema(
  {
    actorUserId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    action: { type: String, required: true },
    targetType: { type: String, required: true },
    targetId: { type: String, default: null },
    detailsJson: { type: String, default: null },
  },
  baseOptions
);

const simulationRunSchema = new Schema(
  {
    scenarioName: { type: String, required: true },
    configJson: { type: String, required: true },
    metricsJson: { type: String, required: true },
  },
  baseOptions
);

export const UserModel = mongoose.models.User || mongoose.model("User", userSchema);
export const CommunityGroupModel =
  mongoose.models.CommunityGroup || mongoose.model("CommunityGroup", communityGroupSchema);
export const DonorProfileModel =
  mongoose.models.DonorProfile || mongoose.model("DonorProfile", donorProfileSchema);
export const FacilityModel =
  mongoose.models.Facility || mongoose.model("Facility", facilitySchema);
export const BloodInventoryModel =
  mongoose.models.BloodInventory || mongoose.model("BloodInventory", bloodInventorySchema);
export const BloodRequestModel =
  mongoose.models.BloodRequest || mongoose.model("BloodRequest", bloodRequestSchema);
export const DonorMatchModel =
  mongoose.models.DonorMatch || mongoose.model("DonorMatch", donorMatchSchema);
export const NotificationLogModel =
  mongoose.models.NotificationLog || mongoose.model("NotificationLog", notificationLogSchema);
export const DonationHistoryModel =
  mongoose.models.DonationHistory || mongoose.model("DonationHistory", donationHistorySchema);
export const FraudReportModel =
  mongoose.models.FraudReport || mongoose.model("FraudReport", fraudReportSchema);
export const AuditLogModel =
  mongoose.models.AuditLog || mongoose.model("AuditLog", auditLogSchema);
export const SimulationRunModel =
  mongoose.models.SimulationRun || mongoose.model("SimulationRun", simulationRunSchema);

export function toId(val: unknown): string {
  if (val instanceof Types.ObjectId) return val.toString();
  if (val && typeof val === "object" && "_id" in val) {
    return String((val as { _id: unknown })._id);
  }
  return String(val ?? "");
}
