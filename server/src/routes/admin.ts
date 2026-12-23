import { Router } from "express";
import mongoose from "mongoose";
import {
  AuditLogModel,
  BloodRequestModel,
  DonorProfileModel,
  FacilityModel,
  FraudReportModel,
  UserModel,
  VERIFICATION_STATUSES,
} from "../models/index.js";
import { HydratedUser, requireRoles } from "../utils/auth.js";
import { recordAuditLog } from "../utils/audit.js";

const router = Router();

router.get("/", requireRoles(["ADMIN"]), async (_req, res) => {
  const [facilities, fraudReports, users, allUsersForLookup, auditLogs, requests, donors] =
    await Promise.all([
      FacilityModel.find({}).sort({ createdAt: -1 }),
      FraudReportModel.find({}).sort({ createdAt: -1 }),
      UserModel.find({}).sort({ createdAt: -1 }).limit(50).select("-passwordHash"),
      UserModel.find({}).select("name role"),
      AuditLogModel.find({}).sort({ createdAt: -1 }).limit(30),
      BloodRequestModel.find({}),
      DonorProfileModel.find({}).select(
        "bloodGroup isAvailable locationPermissionGranted city"
      ),
    ]);

  const facUsers = await UserModel.find({
    _id: { $in: facilities.map((f) => f.userId) },
  }).select("email phone");
  const facUserMap = new Map(facUsers.map((u) => [String(u._id), u.toJSON()]));

  const reqMap = new Map(requests.map((r) => [String(r._id), r.toJSON()]));
  const allUsersMap = new Map(
    allUsersForLookup.map((u) => [String(u._id), u.toJSON()])
  );
  const facMap = new Map(facilities.map((f) => [String(f._id), f.toJSON()]));

  const demandByBloodGroup: Record<string, number> = {};
  const demandByFacility: Record<string, number> = {};
  for (const r of requests) {
    demandByBloodGroup[r.bloodGroup] =
      (demandByBloodGroup[r.bloodGroup] ?? 0) + r.unitsRequired;
    const fac = facMap.get(String(r.facilityId)) as { name?: string } | undefined;
    const facName = fac?.name ?? "Unknown";
    demandByFacility[facName] = (demandByFacility[facName] ?? 0) + r.unitsRequired;
  }

  const donorSupplyByGroup: Record<string, number> = {};
  for (const d of donors) {
    if (d.isAvailable) {
      donorSupplyByGroup[d.bloodGroup] = (donorSupplyByGroup[d.bloodGroup] ?? 0) + 1;
    }
  }

  res.json({
    facilities: facilities.map((f) => ({
      ...f.toJSON(),
      user: facUserMap.get(String(f.userId)) ?? { email: "", phone: "" },
    })),
    fraudReports: fraudReports.map((fr) => ({
      ...fr.toJSON(),
      request: reqMap.get(String(fr.requestId)) ?? {
        requestCode: "N/A",
        patientName: "",
        status: "",
      },
      reporter: allUsersMap.get(String(fr.reporterId)) ?? {
        name: "Reporter",
        role: "USER",
      },
    })),
    users: users.map((u) => u.toJSON()),
    auditLogs: auditLogs.map((l) => ({
      ...l.toJSON(),
      actor: l.actorUserId ? allUsersMap.get(String(l.actorUserId)) ?? null : null,
    })),
    analytics: {
      totalRequests: requests.length,
      escalatedCount: requests.filter((r) => r.status === "ESCALATED").length,
      fulfilledCount: requests.filter((r) => r.status === "FULFILLED").length,
      demandByBloodGroup,
      demandByFacility,
      donorSupplyByGroup,
      permissionConsentRatePct:
        donors.length > 0
          ? Math.round(
              (donors.filter((d) => d.locationPermissionGranted).length / donors.length) *
                100
            )
          : 0,
    },
  });
});

router.patch("/", requireRoles(["ADMIN"]), async (req, res) => {
  try {
    const user = (req as typeof req & { currentUser: HydratedUser }).currentUser;
    const action = String(req.body.action ?? "");

    if (action === "VERIFY_FACILITY") {
      const facilityId = String(req.body.facilityId ?? "");
      const status = String(req.body.status ?? "");
      if (
        !mongoose.isValidObjectId(facilityId) ||
        !VERIFICATION_STATUSES.includes(status as (typeof VERIFICATION_STATUSES)[number])
      ) {
        res.status(400).json({ error: "Invalid facilityId or verification status" });
        return;
      }
      const updated = await FacilityModel.findByIdAndUpdate(
        facilityId,
        {
          verificationStatus: status,
          verifiedAt: status === "VERIFIED" ? new Date() : null,
        },
        { new: true }
      );
      if (!updated) {
        res.status(404).json({ error: "Facility not found" });
        return;
      }
      await recordAuditLog({
        actorUserId: user.id,
        action: `FACILITY_${status}`,
        targetType: "Facility",
        targetId: facilityId,
      });
      res.json({ facility: updated.toJSON() });
      return;
    }

    if (action === "RESOLVE_FRAUD") {
      const reportId = String(req.body.reportId ?? "");
      const status = String(req.body.status || "RESOLVED");
      if (
        !mongoose.isValidObjectId(reportId) ||
        !["OPEN", "RESOLVED", "DISMISSED"].includes(status)
      ) {
        res.status(400).json({ error: "Invalid reportId or status" });
        return;
      }
      const updated = await FraudReportModel.findByIdAndUpdate(
        reportId,
        {
          status,
          ...(req.body.adminNotes ? { adminNotes: String(req.body.adminNotes) } : {}),
        },
        { new: true }
      );
      if (!updated) {
        res.status(404).json({ error: "Fraud report not found" });
        return;
      }
      await recordAuditLog({
        actorUserId: user.id,
        action: "FRAUD_REPORT_UPDATED",
        targetType: "FraudReport",
        targetId: reportId,
        details: { status },
      });
      res.json({ report: updated.toJSON() });
      return;
    }

    if (action === "TOGGLE_USER_ACTIVE") {
      const userId = String(req.body.userId ?? "");
      const isActive = Boolean(req.body.isActive);
      if (!mongoose.isValidObjectId(userId)) {
        res.status(400).json({ error: "Invalid userId" });
        return;
      }
      if (userId === user.id && !isActive) {
        res.status(400).json({ error: "Administrators cannot disable their own account" });
        return;
      }
      const updated = await UserModel.findByIdAndUpdate(
        userId,
        { isActive },
        { new: true }
      ).select("-passwordHash");
      if (!updated) {
        res.status(404).json({ error: "User not found" });
        return;
      }
      await recordAuditLog({
        actorUserId: user.id,
        action: isActive ? "USER_ENABLED" : "USER_DISABLED",
        targetType: "User",
        targetId: userId,
      });
      res.json({ user: updated.toJSON() });
      return;
    }

    res.status(400).json({ error: "Unsupported admin action" });
  } catch (err) {
    console.error("Admin update error:", err);
    res.status(500).json({ error: "Admin update failed" });
  }
});

export default router;
