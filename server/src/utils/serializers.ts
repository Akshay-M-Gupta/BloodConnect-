import {
  BloodRequestModel,
  DonorMatchModel,
  DonorProfileModel,
  FacilityModel,
  FraudReportModel,
  UserModel,
} from "../models/index.js";

export async function hydrateBloodRequest(requestId: string) {
  const doc = await BloodRequestModel.findById(requestId);
  if (!doc) return null;
  const reqObj = doc.toJSON() as Record<string, unknown>;

  const [facility, requester, matches, fraudReports] = await Promise.all([
    FacilityModel.findById(doc.facilityId),
    UserModel.findById(doc.requesterId).select("name role mobileVerified"),
    DonorMatchModel.find({ requestId: doc._id }).sort({ matchScore: -1 }),
    FraudReportModel.find({ requestId: doc._id }),
  ]);

  const donorIds = matches.map((m) => m.donorId);
  const donors = await DonorProfileModel.find({ _id: { $in: donorIds } });
  const userIds = donors.map((d) => d.userId);
  const users = await UserModel.find({ _id: { $in: userIds } }).select("name phone");

  const donorMap = new Map(donors.map((d) => [String(d._id), d.toJSON()]));
  const userMap = new Map(users.map((u) => [String(u._id), u.toJSON()]));

  const hydratedMatches = matches.map((m) => {
    const mJson = m.toJSON() as Record<string, unknown>;
    const donor = donorMap.get(String(m.donorId)) as Record<string, unknown> | undefined;
    const donorUser = donor ? userMap.get(String(donor.userId)) : undefined;
    return {
      ...mJson,
      donor: donor
        ? {
            ...donor,
            user: donorUser ?? { id: String(donor.userId), name: "Donor" },
          }
        : null,
    };
  });

  return {
    ...reqObj,
    facility: facility ? facility.toJSON() : null,
    requester: requester ? requester.toJSON() : null,
    matches: hydratedMatches,
    fraudReports: fraudReports.map((f) => f.toJSON()),
  };
}

export function sanitizeBloodRequestForUser(
  hydrated: NonNullable<Awaited<ReturnType<typeof hydrateBloodRequest>>>,
  user: { id: string; role: string } | null
) {
  const rTyped = hydrated as unknown as {
    requesterId: unknown;
    requestCode: string;
    patientName: string;
    medicalDocNote: string;
    matches: Array<Record<string, unknown>>;
  } & Record<string, unknown>;

  const isPrivileged = Boolean(
    user &&
      (user.role === "ADMIN" ||
        user.role === "HOSPITAL" ||
        user.role === "BLOOD_BANK" ||
        user.id === String(rTyped.requesterId))
  );

  return {
    ...rTyped,
    patientName: isPrivileged ? rTyped.patientName : `Case ${rTyped.requestCode}`,
    medicalDocNote: isPrivileged ? rTyped.medicalDocNote : "Verified Hospital Requisition",
    matches: isPrivileged
      ? rTyped.matches
      : rTyped.matches.map((m) => {
          const donor = m.donor as Record<string, unknown> | null;
          return {
            ...m,
            donor: donor
              ? {
                  ...donor,
                  latitude: null,
                  longitude: null,
                  user: {
                    id: (donor.user as Record<string, unknown>)?.id,
                    name: `Donor #${String(donor.id ?? "").slice(-4)}`,
                  },
                }
              : null,
          };
        }),
  };
}
