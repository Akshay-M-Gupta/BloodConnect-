import { Router } from "express";
import mongoose from "mongoose";
import {
  BLOOD_COMPONENTS,
  BLOOD_GROUPS,
  BloodInventoryModel,
  FacilityModel,
} from "../models/index.js";
import { HydratedUser, requireRoles } from "../utils/auth.js";
import { recordAuditLog } from "../utils/audit.js";

const router = Router();

router.get("/", async (req, res) => {
  const bloodGroup = req.query.bloodGroup ? String(req.query.bloodGroup) : null;
  const component = req.query.component ? String(req.query.component) : null;
  const includePending = req.query.includePending === "true";

  const facilities = await FacilityModel.find(
    includePending ? {} : { verificationStatus: "VERIFIED" }
  ).sort({ facilityType: 1, name: 1 });

  const invFilter: Record<string, unknown> = {
    facilityId: { $in: facilities.map((f) => f._id) },
  };
  if (bloodGroup) invFilter.bloodGroup = bloodGroup;
  if (component) invFilter.component = component;

  const inventoryItems = await BloodInventoryModel.find(invFilter).sort({
    bloodGroup: 1,
    component: 1,
  });

  const invMap = new Map<string, unknown[]>();
  for (const item of inventoryItems) {
    const k = String(item.facilityId);
    const list = invMap.get(k) ?? [];
    list.push(item.toJSON());
    invMap.set(k, list);
  }

  res.json({
    facilities: facilities.map((f) => ({
      ...f.toJSON(),
      inventory: invMap.get(String(f._id)) ?? [],
    })),
  });
});

router.patch("/", requireRoles(["HOSPITAL", "BLOOD_BANK", "ADMIN"]), async (req, res) => {
  try {
    const user = (req as typeof req & { currentUser: HydratedUser }).currentUser;
    const myFac = user.facility as { id?: string; verificationStatus?: string } | null;
    const facilityId = String(req.body.facilityId || myFac?.id || "");
    const bloodGroup = String(req.body.bloodGroup ?? "");
    const component = String(req.body.component ?? "");
    const rawUnits = Number(req.body.unitsAvailable ?? 0);
    const rawReserved = Number(req.body.reservedUnits ?? 0);

    if (!facilityId || !bloodGroup || !component) {
      res.status(400).json({ error: "facilityId, bloodGroup, and component are required" });
      return;
    }

    if (
      !mongoose.isValidObjectId(facilityId) ||
      !BLOOD_GROUPS.includes(bloodGroup as (typeof BLOOD_GROUPS)[number]) ||
      !BLOOD_COMPONENTS.includes(component as (typeof BLOOD_COMPONENTS)[number]) ||
      !Number.isFinite(rawUnits) ||
      !Number.isFinite(rawReserved)
    ) {
      res.status(400).json({ error: "Invalid inventory parameters" });
      return;
    }

    const unitsAvailable = Math.max(0, Math.round(rawUnits));
    const reservedUnits = Math.max(0, Math.round(rawReserved));

    if (user.role !== "ADMIN") {
      if (myFac?.id !== facilityId) {
        res.status(403).json({ error: "You can only update your own facility inventory" });
        return;
      }
      if (myFac?.verificationStatus !== "VERIFIED") {
        res.status(403).json({ error: "Facility must be verified before updating inventory" });
        return;
      }
    }

    const facilityExists = await FacilityModel.exists({ _id: facilityId });
    if (!facilityExists) {
      res.status(404).json({ error: "Facility not found" });
      return;
    }

    const updated = await BloodInventoryModel.findOneAndUpdate(
      { facilityId, bloodGroup, component },
      {
        $set: {
          unitsAvailable,
          reservedUnits,
          lastUpdatedAt: new Date(),
        },
      },
      { upsert: true, new: true }
    );

    await recordAuditLog({
      actorUserId: user.id,
      action: "INVENTORY_UPDATED",
      targetType: "BloodInventory",
      targetId: String(updated._id),
      details: { facilityId, bloodGroup, component, unitsAvailable, reservedUnits },
    });

    res.json({ item: updated.toJSON() });
  } catch (err) {
    console.error("Inventory update error:", err);
    res.status(500).json({ error: "Failed to update inventory" });
  }
});

export default router;
