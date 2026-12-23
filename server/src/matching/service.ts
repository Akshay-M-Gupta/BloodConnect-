import {
  BloodRequestModel,
  DonationHistoryModel,
  DonorMatchModel,
  DonorProfileModel,
  FacilityModel,
  NotificationLogModel,
  UserModel,
  UserRole,
} from "../models/index.js";
import { recordAuditLog } from "../utils/audit.js";
import { hydrateBloodRequest } from "../utils/serializers.js";
import { BloodComponentCode, BloodGroupCode, formatBloodGroup } from "./compatibility.js";
import { MatchableDonor, rankDonorCandidates } from "./engine.js";
import { getRadiusForStage, isFinalRadiusStage } from "./geo.js";

const COMMITTED_STATUSES = ["ACCEPTED", "PREPARING", "TRAVELLING", "ARRIVED", "COMPLETED"];

export async function dispatchMatchingRound(
  requestId: string,
  options?: { expandRadius?: boolean; actorUserId?: string }
) {
  const now = new Date();
  const request = await BloodRequestModel.findById(requestId);
  if (!request) {
    throw new Error("Blood request not found");
  }

  const facility = await FacilityModel.findById(request.facilityId);
  if (!facility) {
    throw new Error("Associated facility not found");
  }

  if (request.status === "CANCELLED" || request.status === "FULFILLED") {
    return {
      request: await hydrateBloodRequest(requestId),
      newlyNotified: 0,
      escalated: false,
      message: "Request already closed.",
    };
  }

  // 1. Expire timed-out NOTIFIED matches
  await DonorMatchModel.updateMany(
    {
      requestId: request._id,
      status: "NOTIFIED",
      expiresAt: { $lt: now },
    },
    { $set: { status: "TIMED_OUT" } }
  );

  const currentMatches = await DonorMatchModel.find({ requestId: request._id });
  const committedCount = currentMatches.filter((m) =>
    COMMITTED_STATUSES.includes(m.status)
  ).length;
  const completedCount = currentMatches.filter((m) => m.status === "COMPLETED").length;

  // 2. If enough commitments obtained, cancel unnecessary pending alerts
  if (committedCount >= request.unitsRequired) {
    await DonorMatchModel.updateMany(
      { requestId: request._id, status: "NOTIFIED" },
      {
        $set: {
          status: "CANCELLED",
          notes: "Auto-cancelled: required donor commitments obtained.",
        },
      }
    );

    const nextStatus =
      completedCount >= request.unitsRequired ? "FULFILLED" : "IN_PROGRESS";

    request.unitsCommitted = committedCount;
    request.status = nextStatus;
    if (nextStatus === "FULFILLED" && !request.fulfilledAt) {
      request.fulfilledAt = now;
    }
    await request.save();

    return {
      request: await hydrateBloodRequest(requestId),
      newlyNotified: 0,
      escalated: false,
      message: "Required donor commitments reached; unnecessary alerts auto-cancelled.",
    };
  }

  // 3. Load active donors
  const [dbDonors, activeUsers] = await Promise.all([
    DonorProfileModel.find({}),
    UserModel.find({ role: "DONOR", isActive: true }).select("name"),
  ]);
  const userMap = new Map(activeUsers.map((u) => [String(u._id), u.name]));

  const activeDonors: MatchableDonor[] = [];
  for (const d of dbDonors) {
    const userName = userMap.get(String(d.userId));
    if (!userName) continue;
    activeDonors.push({
      id: String(d._id),
      userId: String(d.userId),
      name: userName,
      bloodGroup: d.bloodGroup as BloodGroupCode,
      isAvailable: d.isAvailable,
      availabilityStartHour: d.availabilityStartHour,
      availabilityEndHour: d.availabilityEndHour,
      pausedUntil: d.pausedUntil,
      locationPermissionGranted: d.locationPermissionGranted,
      latitude: d.latitude,
      longitude: d.longitude,
      locationUpdatedAt: d.locationUpdatedAt,
      age: d.age,
      gender: d.gender,
      weightKg: d.weightKg,
      lastDonationDate: d.lastDonationDate,
      totalVerifiedDonations: d.totalVerifiedDonations,
      reliabilityScore: d.reliabilityScore,
      medicalSelfCheckOk: d.medicalSelfCheckOk,
      area: d.area,
    });
  }

  const excludedDonorIds = new Set(currentMatches.map((m) => String(m.donorId)));
  let stage = request.currentRadiusStage;
  if (options?.expandRadius && !isFinalRadiusStage(stage)) {
    stage += 1;
  }

  let radiusKm = getRadiusForStage(stage);
  let ranking = rankDonorCandidates(
    {
      bloodGroup: request.bloodGroup as BloodGroupCode,
      component: request.component as BloodComponentCode,
      latitude: facility.latitude,
      longitude: facility.longitude,
      trafficMultiplier: request.trafficMultiplier,
    },
    activeDonors,
    excludedDonorIds,
    radiusKm,
    now
  );

  while (ranking.rankedCandidates.length === 0 && !isFinalRadiusStage(stage)) {
    stage += 1;
    radiusKm = getRadiusForStage(stage);
    ranking = rankDonorCandidates(
      {
        bloodGroup: request.bloodGroup as BloodGroupCode,
        component: request.component as BloodComponentCode,
        latitude: facility.latitude,
        longitude: facility.longitude,
        trafficMultiplier: request.trafficMultiplier,
      },
      activeDonors,
      excludedDonorIds,
      radiusKm,
      now
    );
  }

  // Record permission-denied skips transparently
  for (const deniedDonor of ranking.skippedPermissionDenied) {
    if (!excludedDonorIds.has(deniedDonor.id)) {
      await DonorMatchModel.create({
        requestId: request._id,
        donorId: deniedDonor.id,
        radiusStage: stage,
        distanceKm: 0,
        estimatedMinutes: 0,
        matchScore: 0,
        status: "SKIPPED_LOCATION_DENIED",
        notes: "Skipped: donor has not granted location permission.",
      });
      excludedDonorIds.add(deniedDonor.id);
    }
  }

  const unitsNeeded = request.unitsRequired - committedCount;
  const maxBatch = Math.max(3, unitsNeeded * 3);
  const selected = ranking.rankedCandidates.slice(0, maxBatch);

  if (selected.length > 0) {
    const expiresAt = new Date(now.getTime() + request.responseTimeoutSec * 1000);

    for (const candidate of selected) {
      await DonorMatchModel.create({
        requestId: request._id,
        donorId: candidate.donor.id,
        radiusStage: stage,
        distanceKm: candidate.distanceKm,
        estimatedMinutes: candidate.estimatedMinutes,
        matchScore: candidate.matchScore,
        status: "NOTIFIED",
        notifiedAt: now,
        expiresAt,
      });

      await NotificationLogModel.create({
        requestId: request._id,
        recipientUserId: candidate.donor.userId,
        channel: "IN_APP",
        title: `${request.urgency} ${formatBloodGroup(request.bloodGroup as BloodGroupCode)} Needed (${candidate.distanceKm} km)`,
        body: `${facility.name} requires ${unitsNeeded} unit(s) of ${request.component}. ETA ~${candidate.estimatedMinutes} min. Score: ${candidate.matchScore}/100.`,
        deliveryStatus: "DELIVERED",
        radiusKm,
      });
    }

    request.currentRadiusStage = stage;
    request.currentRadiusKm = radiusKm;
    request.unitsCommitted = committedCount;
    request.status = committedCount > 0 ? "PARTIALLY_FULFILLED" : "SEARCHING_DONORS";
    await request.save();

    await recordAuditLog({
      actorUserId: options?.actorUserId ?? null,
      action: "MATCHING_ROUND_DISPATCHED",
      targetType: "BloodRequest",
      targetId: requestId,
      details: {
        stage,
        radiusKm,
        newlyNotified: selected.length,
        skippedLocationDenied: ranking.skippedPermissionDenied.length,
      },
    });

    return {
      request: await hydrateBloodRequest(requestId),
      newlyNotified: selected.length,
      escalated: false,
      message: `Notified ${selected.length} prioritized donor(s) within ${radiusKm} km.`,
    };
  }

  // 5. Escalation at max radius
  if (isFinalRadiusStage(stage)) {
    const verifiedFacilities = await FacilityModel.find({
      verificationStatus: "VERIFIED",
    }).select("userId");
    const adminUsers = await UserModel.find({ role: "ADMIN" }).select("_id");
    const targetIds = new Set<string>([
      ...verifiedFacilities.map((f) => String(f.userId)),
      ...adminUsers.map((a) => String(a._id)),
    ]);

    if (targetIds.size > 0) {
      await NotificationLogModel.insertMany(
        Array.from(targetIds).map((uid) => ({
          requestId: request._id,
          recipientUserId: uid,
          channel: "ESCALATION",
          title: `ESCALATION: ${request.requestCode} (${formatBloodGroup(request.bloodGroup as BloodGroupCode)})`,
          body: `Insufficient donor commitments within ${radiusKm} km for ${facility.name}. Immediate blood bank inventory check or inter-hospital transfer required.`,
          deliveryStatus: "DELIVERED",
          radiusKm,
        }))
      );
    }

    request.currentRadiusStage = stage;
    request.currentRadiusKm = radiusKm;
    request.unitsCommitted = committedCount;
    request.status = "ESCALATED";
    request.escalatedAt = now;
    request.escalationReason = `Exhausted progressive radius search up to ${radiusKm} km with ${committedCount}/${request.unitsRequired} commitments.`;
    await request.save();

    await recordAuditLog({
      actorUserId: options?.actorUserId ?? null,
      action: "EMERGENCY_REQUEST_ESCALATED",
      targetType: "BloodRequest",
      targetId: requestId,
      details: { finalRadiusKm: radiusKm, notifiedAuthorities: targetIds.size },
    });

    return {
      request: await hydrateBloodRequest(requestId),
      newlyNotified: 0,
      escalated: true,
      message: `Escalated to ${targetIds.size} verified blood banks, hospitals, and administrators.`,
    };
  }

  return {
    request: await hydrateBloodRequest(requestId),
    newlyNotified: 0,
    escalated: false,
    message: "No new donors available in this step.",
  };
}

export type DonorActionType =
  | "ACCEPT"
  | "DECLINE"
  | "PREPARING"
  | "TRAVELLING"
  | "ARRIVED"
  | "COMPLETED"
  | "CANCEL";

export async function handleDonorMatchAction(params: {
  matchId: string;
  actorUserId: string;
  actorRole: UserRole;
  actorFacilityVerified?: boolean;
  action: DonorActionType;
  notes?: string;
}) {
  const now = new Date();
  const match = await DonorMatchModel.findById(params.matchId);
  if (!match) throw new Error("Donor match record not found");

  const [donor, request] = await Promise.all([
    DonorProfileModel.findById(match.donorId),
    BloodRequestModel.findById(match.requestId),
  ]);
  if (!donor || !request) throw new Error("Associated donor or request not found");

  if (request.status === "CANCELLED" || request.status === "FULFILLED") {
    throw new Error(`Cannot update donor match for a ${request.status} request`);
  }

  const donorUser = await UserModel.findById(donor.userId).select("name");

  const isOwner = String(donor.userId) === params.actorUserId;
  const isVerifiedStaff =
    params.actorRole === "ADMIN" ||
    ((params.actorRole === "HOSPITAL" || params.actorRole === "BLOOD_BANK") &&
      Boolean(params.actorFacilityVerified));

  if (!isOwner && !isVerifiedStaff) {
    throw new Error("Unauthorized to update this donor match");
  }

  const allowedFrom: Record<DonorActionType, string[]> = {
    ACCEPT: ["NOTIFIED"],
    DECLINE: ["NOTIFIED"],
    PREPARING: ["ACCEPTED"],
    TRAVELLING: ["ACCEPTED", "PREPARING"],
    ARRIVED: ["TRAVELLING"],
    COMPLETED: ["ACCEPTED", "PREPARING", "TRAVELLING", "ARRIVED"],
    CANCEL: ["ACCEPTED", "PREPARING", "TRAVELLING"],
  };

  if (!allowedFrom[params.action].includes(match.status)) {
    throw new Error(
      `Invalid transition: cannot perform ${params.action} when match status is ${match.status}`
    );
  }

  if (params.action === "ACCEPT" && match.expiresAt && match.expiresAt < now) {
    match.status = "TIMED_OUT";
    await match.save();
    throw new Error("Match invitation has expired");
  }

  let nextStatus = match.status;
  let triggerReplacement = false;

  switch (params.action) {
    case "ACCEPT":
      if (!donor.locationPermissionGranted) {
        throw new Error(
          "Location permission is required to confirm emergency donor matching."
        );
      }
      nextStatus = "ACCEPTED";
      break;
    case "DECLINE":
      nextStatus = "DECLINED";
      triggerReplacement = true;
      break;
    case "PREPARING":
      nextStatus = "PREPARING";
      break;
    case "TRAVELLING":
      nextStatus = "TRAVELLING";
      break;
    case "ARRIVED":
      nextStatus = "ARRIVED";
      break;
    case "COMPLETED":
      nextStatus = "COMPLETED";
      break;
    case "CANCEL":
      nextStatus = "CANCELLED";
      triggerReplacement = true;
      break;
  }

  const wasCommitted = COMMITTED_STATUSES.includes(match.status);
  const previousStatus = match.status;

  match.status = nextStatus;
  if (!match.respondedAt) match.respondedAt = now;
  if (nextStatus === "ARRIVED") match.arrivedAt = now;
  if (nextStatus === "COMPLETED") match.completedAt = now;
  if (params.notes) match.notes = params.notes;
  await match.save();

  if (nextStatus === "COMPLETED" && previousStatus !== "COMPLETED") {
    donor.totalVerifiedDonations += 1;
    donor.lastDonationDate = now;
    donor.reliabilityScore = Math.min(100, donor.reliabilityScore + 1.5);
    await donor.save();

    await DonationHistoryModel.create({
      donorId: donor._id,
      facilityId: request.facilityId,
      requestId: request._id,
      bloodGroup: request.bloodGroup,
      component: request.component,
      unitsDonated: 1,
      donatedAt: now,
      verifiedByHospital: true,
    });
  } else if (wasCommitted && nextStatus === "CANCELLED") {
    donor.reliabilityScore = Math.max(40, donor.reliabilityScore - 4);
    await donor.save();
  }

  await NotificationLogModel.create({
    requestId: request._id,
    recipientUserId: request.requesterId,
    channel: "IN_APP",
    title: `Donor Update (${request.requestCode}): ${nextStatus}`,
    body: `${donorUser?.name ?? "Donor"} updated status to ${nextStatus} (${match.distanceKm} km, ETA ${match.estimatedMinutes} min).`,
    deliveryStatus: "DELIVERED",
  });

  const dispatchResult = await dispatchMatchingRound(String(request._id), {
    actorUserId: params.actorUserId,
  });

  await recordAuditLog({
    actorUserId: params.actorUserId,
    action: `DONOR_MATCH_${params.action}`,
    targetType: "DonorMatch",
    targetId: String(match._id),
    details: {
      requestId: String(request._id),
      replacementTriggered: triggerReplacement,
    },
  });

  return dispatchResult;
}
