import crypto from "crypto";
import { Router } from "express";
import mongoose from "mongoose";
import {
  BLOOD_COMPONENTS,
  BLOOD_GROUPS,
  BloodRequestModel,
  DonorMatchModel,
  FacilityModel,
  FraudReportModel,
  NotificationLogModel,
  URGENCY_LEVELS,
  UserModel,
} from "../models/index.js";
import { getCurrentUserFromRequest } from "../utils/auth.js";
import { recordAuditLog } from "../utils/audit.js";
import { hydrateBloodRequest, sanitizeBloodRequestForUser } from "../utils/serializers.js";
import { BloodGroupCode, isRareBloodGroup } from "../matching/compatibility.js";
import { dispatchMatchingRound } from "../matching/service.js";

const router = Router();

router.get("/", async (req, res) => {
  const user = await getCurrentUserFromRequest(req);
  const docs = await BloodRequestModel.find({}).sort({ createdAt: -1 }).limit(40);
  const hydrated = await Promise.all(docs.map((d) => hydrateBloodRequest(String(d._id))));

  const sanitized = hydrated
    .filter((r): r is NonNullable<typeof r> => r !== null)
    .map((r) => sanitizeBloodRequestForUser(r, user));

  res.json({ requests: sanitized });
});

router.post("/", async (req, res) => {
  try {
    const user = await getCurrentUserFromRequest(req);
    if (!user) {
      res.status(401).json({ error: "Sign in required to submit a blood request" });
      return;
    }

    const facilityId = String(req.body.facilityId ?? "");
    const patientName = String(req.body.patientName ?? "").trim();
    const rawAge = Number(req.body.patientAge ?? 35);
    const patientAge = Number.isFinite(rawAge) ? Math.min(120, Math.max(0, rawAge)) : NaN;
    const bloodGroup = String(req.body.bloodGroup ?? "") as BloodGroupCode;
    const component = String(req.body.component || "WHOLE_BLOOD");
    const rawUnits = Number(req.body.unitsRequired ?? 1);
    const unitsRequired = Number.isFinite(rawUnits)
      ? Math.min(10, Math.max(1, Math.round(rawUnits)))
      : NaN;
    const urgency = String(req.body.urgency || "HIGH");
    const medicalDocNote = String(req.body.medicalDocNote ?? "").trim();
    const medicalDocRef = req.body.medicalDocRef
      ? String(req.body.medicalDocRef).trim()
      : null;
    const rawTraffic = Number(req.body.trafficMultiplier ?? 1.25);
    const trafficMultiplier = Number.isFinite(rawTraffic)
      ? Math.min(3, Math.max(0.8, rawTraffic))
      : 1.25;

    if (!facilityId || !patientName || !bloodGroup || !medicalDocNote) {
      res.status(400).json({
        error: "Hospital, patient name, blood group, and medical requisition note are required",
      });
      return;
    }

    if (!mongoose.isValidObjectId(facilityId)) {
      res.status(400).json({ error: "Invalid facility ID" });
      return;
    }

    if (
      !BLOOD_GROUPS.includes(bloodGroup) ||
      !BLOOD_COMPONENTS.includes(component as (typeof BLOOD_COMPONENTS)[number]) ||
      !URGENCY_LEVELS.includes(urgency as (typeof URGENCY_LEVELS)[number]) ||
      !Number.isFinite(patientAge) ||
      !Number.isFinite(unitsRequired)
    ) {
      res.status(400).json({ error: "Invalid blood group, component, urgency, age, or units" });
      return;
    }

    const facility = await FacilityModel.findById(facilityId);
    if (!facility) {
      res.status(404).json({ error: "Selected facility not found" });
      return;
    }

    const sixHoursAgo = new Date(Date.now() - 6 * 3600 * 1000);
    const duplicateCandidate = await BloodRequestModel.findOne({
      facilityId,
      bloodGroup,
      patientName,
      createdAt: { $gte: sixHoursAgo },
      status: { $nin: ["CANCELLED", "FULFILLED"] },
    });

    const facObj = user.facility as { verificationStatus?: string } | null;
    const isAutoVerified =
      (user.role === "HOSPITAL" || user.role === "BLOOD_BANK" || user.role === "ADMIN") &&
      (user.role === "ADMIN" || facObj?.verificationStatus === "VERIFIED");

    let requestCode = "";
    for (let attempt = 0; attempt < 10; attempt++) {
      const candidate = `BC-2026-${crypto.randomInt(100000, 1000000)}`;
      const exists = await BloodRequestModel.exists({ requestCode: candidate });
      if (!exists) {
        requestCode = candidate;
        break;
      }
    }
    if (!requestCode) {
      requestCode = `BC-2026-${Date.now().toString(36).toUpperCase()}`;
    }
    const rare = isRareBloodGroup(bloodGroup);

    const created = await BloodRequestModel.create({
      requestCode,
      requesterId: user.id,
      facilityId,
      patientName,
      patientAge,
      bloodGroup,
      component,
      unitsRequired,
      urgency,
      isRareGroup: rare,
      medicalDocNote,
      medicalDocRef,
      duplicateWarning: Boolean(duplicateCandidate),
      trafficMultiplier,
      status: isAutoVerified ? "SEARCHING_DONORS" : "PENDING_VERIFICATION",
      verifiedById: isAutoVerified ? user.id : null,
      verifiedAt: isAutoVerified ? new Date() : null,
    });

    await recordAuditLog({
      actorUserId: user.id,
      action: "BLOOD_REQUEST_CREATED",
      targetType: "BloodRequest",
      targetId: String(created._id),
      details: {
        requestCode,
        bloodGroup,
        unitsRequired,
        duplicateWarning: Boolean(duplicateCandidate),
        autoVerified: isAutoVerified,
      },
    });

    let dispatchSummary = null;
    if (isAutoVerified) {
      dispatchSummary = await dispatchMatchingRound(String(created._id), {
        actorUserId: user.id,
      });
    } else {
      await NotificationLogModel.create({
        requestId: created._id,
        recipientUserId: facility.userId,
        channel: "IN_APP",
        title: `Verification Needed: ${requestCode}`,
        body: `${patientName} requires ${unitsRequired} unit(s) of ${bloodGroup}. Please verify medical document ${medicalDocRef || "note"}.`,
        deliveryStatus: "DELIVERED",
      });
    }

    res.status(201).json({
      request: dispatchSummary?.request ?? (await hydrateBloodRequest(String(created._id))),
      duplicateWarning: Boolean(duplicateCandidate),
      dispatchSummary,
    });
  } catch (err) {
    console.error("Create request error:", err);
    res.status(500).json({ error: "Failed to create blood request" });
  }
});

router.get("/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(404).json({ error: "Request not found" });
    return;
  }
  const user = await getCurrentUserFromRequest(req);
  const hydrated = await hydrateBloodRequest(req.params.id);
  if (!hydrated) {
    res.status(404).json({ error: "Request not found" });
    return;
  }

  const sanitized = sanitizeBloodRequestForUser(hydrated, user);
  const isPrivileged = Boolean(
    user &&
      (user.role === "ADMIN" ||
        user.role === "HOSPITAL" ||
        user.role === "BLOOD_BANK" ||
        user.id === String((hydrated as Record<string, unknown>).requesterId))
  );

  const notifications = isPrivileged
    ? await NotificationLogModel.find({ requestId: req.params.id })
        .sort({ createdAt: -1 })
        .limit(25)
    : user
      ? await NotificationLogModel.find({
          requestId: req.params.id,
          recipientUserId: user.id,
        })
          .sort({ createdAt: -1 })
          .limit(25)
      : [];

  res.json({
    request: {
      ...sanitized,
      notifications: notifications.map((n) => n.toJSON()),
    },
  });
});

router.patch("/:id", async (req, res) => {
  try {
    const user = await getCurrentUserFromRequest(req);
    if (!user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      res.status(404).json({ error: "Request not found" });
      return;
    }
    const action = String(req.body.action ?? "");
    const existing = await BloodRequestModel.findById(id);
    if (!existing) {
      res.status(404).json({ error: "Request not found" });
      return;
    }

    const facility = await FacilityModel.findById(existing.facilityId);
    const facObj = user.facility as { verificationStatus?: string } | null;
    const isVerifiedStaff =
      user.role === "ADMIN" ||
      ((user.role === "HOSPITAL" || user.role === "BLOOD_BANK") &&
        facObj?.verificationStatus === "VERIFIED");

    if (
      (existing.status === "CANCELLED" || existing.status === "FULFILLED") &&
      action !== "FLAG_FRAUD"
    ) {
      res.status(400).json({ error: `Request is already ${existing.status}` });
      return;
    }

    if (action === "VERIFY_AND_DISPATCH") {
      if (!isVerifiedStaff) {
        res.status(403).json({
          error: "Only verified hospitals, blood banks, or admins can verify requests",
        });
        return;
      }
      if (existing.status !== "PENDING_VERIFICATION") {
        res.status(400).json({ error: "Request is already verified or closed" });
        return;
      }
      existing.status = "SEARCHING_DONORS";
      existing.verifiedById = user.id as never;
      existing.verifiedAt = new Date();
      await existing.save();
      const result = await dispatchMatchingRound(id, { actorUserId: user.id });
      res.json(result);
      return;
    }

    if (action === "EXPAND_RADIUS") {
      if (!isVerifiedStaff && String(existing.requesterId) !== user.id) {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
      const result = await dispatchMatchingRound(id, {
        expandRadius: true,
        actorUserId: user.id,
      });
      res.json(result);
      return;
    }

    if (action === "ESCALATE") {
      if (!isVerifiedStaff && String(existing.requesterId) !== user.id) {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
      const authorities = await UserModel.find({
        role: { $in: ["ADMIN", "BLOOD_BANK", "HOSPITAL"] },
      }).select("_id");

      await NotificationLogModel.insertMany(
        authorities.map((a) => ({
          requestId: existing._id,
          recipientUserId: a._id,
          channel: "ESCALATION",
          title: `Manual Emergency Escalation: ${existing.requestCode}`,
          body: `${facility?.name ?? "Hospital"} escalated ${existing.bloodGroup} (${existing.unitsRequired} units) to blood banks and administrators.`,
          deliveryStatus: "DELIVERED",
          radiusKm: existing.currentRadiusKm,
        }))
      );

      existing.status = "ESCALATED";
      existing.escalatedAt = new Date();
      existing.escalationReason = String(
        req.body.reason || "Manually escalated to participating blood banks and hospitals."
      );
      await existing.save();
      await recordAuditLog({
        actorUserId: user.id,
        action: "MANUAL_ESCALATION",
        targetType: "BloodRequest",
        targetId: id,
      });
      res.json({ request: await hydrateBloodRequest(id), escalated: true });
      return;
    }

    if (action === "CANCEL") {
      if (!isVerifiedStaff && String(existing.requesterId) !== user.id) {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
      await DonorMatchModel.updateMany(
        { requestId: existing._id, status: "NOTIFIED" },
        { $set: { status: "CANCELLED", notes: "Request cancelled by requester/hospital." } }
      );
      existing.status = "CANCELLED";
      existing.cancelledAt = new Date();
      await existing.save();
      await recordAuditLog({
        actorUserId: user.id,
        action: "REQUEST_CANCELLED",
        targetType: "BloodRequest",
        targetId: id,
      });
      res.json({ request: await hydrateBloodRequest(id) });
      return;
    }

    if (action === "FLAG_FRAUD") {
      const reason = String(
        req.body.reason || "Suspicious or unverified emergency claim"
      );
      await FraudReportModel.create({
        requestId: existing._id,
        reporterId: user.id,
        reason,
      });
      existing.fraudFlagged = true;
      existing.fraudReason = reason;
      await existing.save();
      await recordAuditLog({
        actorUserId: user.id,
        action: "REQUEST_FLAGGED_SUSPICIOUS",
        targetType: "BloodRequest",
        targetId: id,
        details: { reason },
      });
      res.json({ request: await hydrateBloodRequest(id) });
      return;
    }

    res.status(400).json({ error: "Unknown action" });
  } catch (err) {
    console.error("Update request error:", err);
    res.status(500).json({ error: "Failed to update request" });
  }
});

export default router;
