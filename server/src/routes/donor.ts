import { Router } from "express";
import mongoose from "mongoose";
import {
  BloodRequestModel,
  CommunityGroupModel,
  DonationHistoryModel,
  DonorMatchModel,
  DonorProfileModel,
  FacilityModel,
} from "../models/index.js";
import { getCurrentUserFromRequest, HydratedUser, requireRoles } from "../utils/auth.js";
import { recordAuditLog } from "../utils/audit.js";
import { evaluateDonorEligibility } from "../matching/compatibility.js";
import { DonorActionType, handleDonorMatchAction } from "../matching/service.js";

const router = Router();

const VALID_ACTIONS: DonorActionType[] = [
  "ACCEPT",
  "DECLINE",
  "PREPARING",
  "TRAVELLING",
  "ARRIVED",
  "COMPLETED",
  "CANCEL",
];

router.get("/profile", requireRoles(["DONOR", "ADMIN"]), async (req, res) => {
  const user = (req as typeof req & { currentUser: HydratedUser }).currentUser;
  const profile = await DonorProfileModel.findOne({ userId: user.id }).populate(
    "communityGroupId"
  );
  const groups = await CommunityGroupModel.find({});
  const groupCounts = await DonorProfileModel.aggregate([
    { $match: { communityGroupId: { $ne: null } } },
    { $group: { _id: "$communityGroupId", count: { $sum: 1 } } },
  ]);
  const countMap = new Map(groupCounts.map((g) => [String(g._id), g.count as number]));

  const hydratedGroups = groups.map((g) => ({
    ...g.toJSON(),
    _count: { members: countMap.get(String(g._id)) ?? 0 },
  }));

  if (!profile) {
    res.json({ profile: null, eligibility: null, groups: hydratedGroups });
    return;
  }

  const [matches, history] = await Promise.all([
    DonorMatchModel.find({ donorId: profile._id }).sort({ notifiedAt: -1 }),
    DonationHistoryModel.find({ donorId: profile._id }).sort({ donatedAt: -1 }),
  ]);

  const requestIds = matches.map((m) => m.requestId);
  const requests = await BloodRequestModel.find({ _id: { $in: requestIds } });
  const facIds = [
    ...requests.map((r) => r.facilityId),
    ...history.map((h) => h.facilityId),
  ];
  const facilities = await FacilityModel.find({ _id: { $in: facIds } }).select(
    "name address city latitude longitude emergencyHotline"
  );

  const reqMap = new Map(requests.map((r) => [String(r._id), r.toJSON()]));
  const facMap = new Map(facilities.map((f) => [String(f._id), f.toJSON()]));

  const hydratedMatches = matches.map((m) => {
    const reqObj = reqMap.get(String(m.requestId)) as Record<string, unknown> | undefined;
    const facObj = reqObj ? facMap.get(String(reqObj.facilityId)) : undefined;
    return {
      ...m.toJSON(),
      request: reqObj ? { ...reqObj, facility: facObj ?? null } : null,
    };
  });

  const hydratedHistory = history.map((h) => ({
    ...h.toJSON(),
    facility: facMap.get(String(h.facilityId)) ?? null,
  }));

  const eligibility = evaluateDonorEligibility({
    age: profile.age,
    gender: profile.gender,
    weightKg: profile.weightKg,
    lastDonationDate: profile.lastDonationDate,
    medicalSelfCheckOk: profile.medicalSelfCheckOk,
  });

  const pJson = profile.toJSON() as Record<string, unknown>;
  const populatedGroup = pJson.communityGroupId as Record<string, unknown> | null;
  pJson.communityGroup = populatedGroup ?? null;
  pJson.communityGroupId = populatedGroup?.id ? String(populatedGroup.id) : null;
  pJson.matches = hydratedMatches;
  pJson.donationHistory = hydratedHistory;

  res.json({ profile: pJson, eligibility, groups: hydratedGroups });
});

router.patch("/profile", requireRoles(["DONOR"]), async (req, res) => {
  try {
    const user = (req as typeof req & { currentUser: HydratedUser }).currentUser;
    const existing = await DonorProfileModel.findOne({ userId: user.id });
    if (!existing) {
      res.status(404).json({ error: "Donor profile not found" });
      return;
    }

    if (typeof req.body.isAvailable === "boolean") {
      existing.isAvailable = req.body.isAvailable;
    }
    if (req.body.availabilityStartHour !== undefined) {
      const startHour = Number(req.body.availabilityStartHour);
      if (!Number.isFinite(startHour)) {
        res.status(400).json({ error: "Invalid availability start hour" });
        return;
      }
      existing.availabilityStartHour = Math.max(0, Math.min(23, Math.round(startHour)));
    }
    if (req.body.availabilityEndHour !== undefined) {
      const endHour = Number(req.body.availabilityEndHour);
      if (!Number.isFinite(endHour)) {
        res.status(400).json({ error: "Invalid availability end hour" });
        return;
      }
      existing.availabilityEndHour = Math.max(0, Math.min(23, Math.round(endHour)));
    }
    if (req.body.pauseHours !== undefined) {
      const hours = Number(req.body.pauseHours);
      if (!Number.isFinite(hours) || hours < 0) {
        res.status(400).json({ error: "Invalid pauseHours value" });
        return;
      }
      existing.pausedUntil =
        hours > 0 ? new Date(Date.now() + hours * 3600 * 1000) : null;
    }
    if (typeof req.body.locationPermissionGranted === "boolean") {
      existing.locationPermissionGranted = req.body.locationPermissionGranted;
      if (!req.body.locationPermissionGranted) {
        existing.latitude = null;
        existing.longitude = null;
        existing.locationUpdatedAt = null;
      }
    }
    if (req.body.latitude !== undefined || req.body.longitude !== undefined) {
      const lat = Number(req.body.latitude);
      const lon = Number(req.body.longitude);
      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lon) ||
        lat < -90 ||
        lat > 90 ||
        lon < -180 ||
        lon > 180
      ) {
        res.status(400).json({ error: "Invalid latitude or longitude coordinates" });
        return;
      }
      if (req.body.locationPermissionGranted ?? existing.locationPermissionGranted) {
        existing.locationPermissionGranted = true;
        existing.latitude = lat;
        existing.longitude = lon;
        existing.locationUpdatedAt = new Date();
      }
    }
    if (typeof req.body.area === "string" && req.body.area.trim()) {
      existing.area = req.body.area.trim();
    }
    if (typeof req.body.medicalSelfCheckOk === "boolean") {
      existing.medicalSelfCheckOk = req.body.medicalSelfCheckOk;
    }
    if (typeof req.body.rareDonorOptIn === "boolean") {
      existing.rareDonorOptIn = req.body.rareDonorOptIn;
    }
    if (req.body.communityGroupId !== undefined) {
      if (req.body.communityGroupId === null || req.body.communityGroupId === "") {
        existing.communityGroupId = null;
      } else {
        const groupId = String(req.body.communityGroupId);
        if (!mongoose.isValidObjectId(groupId)) {
          res.status(400).json({ error: "Invalid communityGroupId" });
          return;
        }
        const groupExists = await CommunityGroupModel.exists({ _id: groupId });
        if (!groupExists) {
          res.status(404).json({ error: "Community group not found" });
          return;
        }
        existing.communityGroupId = groupId as never;
      }
    }

    await existing.save();

    await recordAuditLog({
      actorUserId: user.id,
      action: "DONOR_PREFERENCES_UPDATED",
      targetType: "DonorProfile",
      targetId: String(existing._id),
      details: {
        isAvailable: existing.isAvailable,
        locationPermissionGranted: existing.locationPermissionGranted,
        pausedUntil: existing.pausedUntil,
      },
    });

    res.json({ profile: existing.toJSON() });
  } catch (err) {
    console.error("Update donor profile error:", err);
    res.status(500).json({ error: "Failed to update donor settings" });
  }
});

router.post("/matches/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      res.status(404).json({ error: "Donor match record not found" });
      return;
    }
    const user = await getCurrentUserFromRequest(req);
    if (!user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    const action = req.body.action as DonorActionType;
    if (!VALID_ACTIONS.includes(action)) {
      res.status(400).json({ error: "Invalid donor match action" });
      return;
    }

    const facObj = user.facility as { verificationStatus?: string } | null;
    const result = await handleDonorMatchAction({
      matchId: req.params.id,
      actorUserId: user.id,
      actorRole: user.role,
      actorFacilityVerified: facObj?.verificationStatus === "VERIFIED",
      action,
      notes: req.body.notes ? String(req.body.notes) : undefined,
    });

    res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Action failed";
    const status = msg.includes("Unauthorized")
      ? 403
      : msg.includes("not found")
        ? 404
        : 400;
    res.status(status).json({ error: msg });
  }
});

export default router;
