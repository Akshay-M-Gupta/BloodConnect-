import { Router } from "express";
import {
  BloodRequestModel,
  CommunityGroupModel,
  DonorMatchModel,
  DonorProfileModel,
  FacilityModel,
} from "../models/index.js";

const router = Router();

router.get("/", async (_req, res) => {
  const activeStatuses = [
    "PENDING_VERIFICATION",
    "SEARCHING_DONORS",
    "PARTIALLY_FULFILLED",
    "AWAITING_ADDITIONAL_DONORS",
    "IN_PROGRESS",
    "ESCALATED",
  ];

  const [
    activeRequestsCount,
    verifiedFacilitiesCount,
    availableDonorsCount,
    totalDonorsCount,
    communityGroups,
    recentDocs,
    donorsForRadar,
  ] = await Promise.all([
    BloodRequestModel.countDocuments({ status: { $in: activeStatuses } }),
    FacilityModel.countDocuments({ verificationStatus: "VERIFIED" }),
    DonorProfileModel.countDocuments({ isAvailable: true, locationPermissionGranted: true }),
    DonorProfileModel.countDocuments({}),
    CommunityGroupModel.find({}),
    BloodRequestModel.find({}).sort({ createdAt: -1 }).limit(6),
    DonorProfileModel.find({
      locationPermissionGranted: true,
      latitude: { $ne: null },
      longitude: { $ne: null },
    }).select("bloodGroup isAvailable latitude longitude area reliabilityScore"),
  ]);

  const groupCounts = await DonorProfileModel.aggregate([
    { $match: { communityGroupId: { $ne: null } } },
    { $group: { _id: "$communityGroupId", count: { $sum: 1 } } },
  ]);
  const countMap = new Map(groupCounts.map((g) => [String(g._id), g.count as number]));

  const facilityIds = recentDocs.map((r) => r.facilityId);
  const requestIds = recentDocs.map((r) => r._id);
  const [facilities, matches] = await Promise.all([
    FacilityModel.find({ _id: { $in: facilityIds } }).select(
      "name city latitude longitude facilityType"
    ),
    DonorMatchModel.find({ requestId: { $in: requestIds } }).select(
      "requestId status distanceKm estimatedMinutes radiusStage matchScore"
    ),
  ]);

  const facMap = new Map(facilities.map((f) => [String(f._id), f.toJSON()]));
  const matchMap = new Map<string, unknown[]>();
  for (const m of matches) {
    const k = String(m.requestId);
    const list = matchMap.get(k) ?? [];
    list.push(m.toJSON());
    matchMap.set(k, list);
  }

  res.json({
    stats: {
      activeRequestsCount,
      verifiedFacilitiesCount,
      availableDonorsCount,
      totalDonorsCount,
    },
    communityGroups: communityGroups.map((g) => ({
      ...g.toJSON(),
      _count: { members: countMap.get(String(g._id)) ?? 0 },
    })),
    recentRequests: recentDocs.map((r) => ({
      ...r.toJSON(),
      facility: facMap.get(String(r.facilityId)) ?? null,
      matches: matchMap.get(String(r._id)) ?? [],
    })),
    donorsForRadar: donorsForRadar.map((d) => d.toJSON()),
  });
});

export default router;
