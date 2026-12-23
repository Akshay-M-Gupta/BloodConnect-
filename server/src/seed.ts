import {
  AuditLogModel,
  BLOOD_COMPONENTS,
  BLOOD_GROUPS,
  BloodInventoryModel,
  BloodRequestModel,
  CommunityGroupModel,
  DonationHistoryModel,
  DonorMatchModel,
  DonorProfileModel,
  FacilityModel,
  FraudReportModel,
  NotificationLogModel,
  SimulationRunModel,
  UserModel,
} from "./models/index.js";
import { hashPassword } from "./utils/auth.js";
import { runEmergencySimulation } from "./matching/simulation.js";

let seededReady = false;
let seedPromise: Promise<boolean> | null = null;

export async function seedDatabase(options?: { force?: boolean }): Promise<boolean> {
  if (!options?.force) {
    if (seededReady) return false;
    if (seedPromise) return seedPromise;
    seedPromise = runSeed(options).finally(() => {
      seedPromise = null;
    });
    return seedPromise;
  }
  seededReady = false;
  return runSeed(options);
}

async function runSeed(options?: { force?: boolean }): Promise<boolean> {
  if (!options?.force) {
    const count = await UserModel.countDocuments();
    if (count > 0) {
      seededReady = true;
      return false;
    }
  } else {
    await Promise.all([
      AuditLogModel.deleteMany({}),
      FraudReportModel.deleteMany({}),
      NotificationLogModel.deleteMany({}),
      DonationHistoryModel.deleteMany({}),
      DonorMatchModel.deleteMany({}),
      BloodRequestModel.deleteMany({}),
      BloodInventoryModel.deleteMany({}),
      FacilityModel.deleteMany({}),
      DonorProfileModel.deleteMany({}),
      CommunityGroupModel.deleteMany({}),
      SimulationRunModel.deleteMany({}),
      UserModel.deleteMany({}),
    ]);
  }

  const demoPasswordHash = hashPassword("BloodConnect@2026");

  // 1. Admin
  const admin = await UserModel.create({
    email: "admin@bloodconnect.org",
    phone: "+919800000001",
    passwordHash: demoPasswordHash,
    name: "Dr. Kavita Shah (State Nodal Admin)",
    role: "ADMIN",
    language: "en",
    mobileVerified: true,
  });

  // 2. Community Donor Groups
  const [campusGroup, techGroup, neighborhoodGroup] = await Promise.all([
    CommunityGroupModel.create({
      name: "Gujarat University Red Ribbon Club",
      category: "CAMPUS",
      city: "Ahmedabad",
      description: "Verified university student & faculty rapid-response blood donor network.",
    }),
    CommunityGroupModel.create({
      name: "SG Highway Tech & Startup Donors",
      category: "CORPORATE",
      city: "Ahmedabad",
      description: "Daytime office volunteers covering Prahlad Nagar, Bodakdev & Thaltej.",
    }),
    CommunityGroupModel.create({
      name: "Navrangpura & Ellisbridge Rapid Circle",
      category: "NEIGHBORHOOD",
      city: "Ahmedabad",
      description: "24/7 neighborhood responders near SVP and VS Hospitals.",
    }),
  ]);

  // 3. Hospitals & Blood Banks
  const svpUser = await UserModel.create({
    email: "svp@bloodconnect.org",
    phone: "+917926577621",
    passwordHash: demoPasswordHash,
    name: "SVP Hospital Blood Coordinator",
    role: "HOSPITAL",
    language: "gu",
    mobileVerified: true,
  });

  const svpFacility = await FacilityModel.create({
    userId: svpUser._id,
    name: "Sardar Vallabhbhai Patel (SVP) Institute of Medical Sciences",
    facilityType: "HOSPITAL",
    registrationNumber: "GJ-AMD-HOSP-1042",
    verificationStatus: "VERIFIED",
    verifiedAt: new Date(),
    address: "Ellisbridge, Near Riverfront West, Ahmedabad",
    city: "Ahmedabad",
    latitude: 23.0217,
    longitude: 72.57,
    phone: "+917926577621",
    emergencyHotline: "108 / +917926577000",
  });

  const civilUser = await UserModel.create({
    email: "civil@bloodconnect.org",
    phone: "+917922683721",
    passwordHash: demoPasswordHash,
    name: "Civil Hospital Asarwa Desk",
    role: "HOSPITAL",
    language: "hi",
    mobileVerified: true,
  });

  const civilFacility = await FacilityModel.create({
    userId: civilUser._id,
    name: "Civil Hospital Ahmedabad (Asarwa)",
    facilityType: "HOSPITAL",
    registrationNumber: "GJ-AMD-HOSP-1001",
    verificationStatus: "VERIFIED",
    verifiedAt: new Date(),
    address: "Asarwa, Haripura, Ahmedabad",
    city: "Ahmedabad",
    latitude: 23.0525,
    longitude: 72.6025,
    phone: "+917922683721",
    emergencyHotline: "+917922681080",
  });

  const prathamaUser = await UserModel.create({
    email: "prathama@bloodconnect.org",
    phone: "+917926600101",
    passwordHash: demoPasswordHash,
    name: "Prathama Blood Centre Officer",
    role: "BLOOD_BANK",
    language: "en",
    mobileVerified: true,
  });

  const prathamaFacility = await FacilityModel.create({
    userId: prathamaUser._id,
    name: "Prathama Blood Centre (Regional Bank)",
    facilityType: "BLOOD_BANK",
    registrationNumber: "GJ-AMD-BB-2099",
    verificationStatus: "VERIFIED",
    verifiedAt: new Date(),
    address: "C.V. Raman Marg, Vasna, Ahmedabad",
    city: "Ahmedabad",
    latitude: 23.0042,
    longitude: 72.5495,
    phone: "+917926600101",
    emergencyHotline: "+917926600999",
  });

  const pendingHospUser = await UserModel.create({
    email: "newcare@bloodconnect.org",
    phone: "+917940012233",
    passwordHash: demoPasswordHash,
    name: "Sterling Care Trauma Unit",
    role: "HOSPITAL",
    language: "en",
    mobileVerified: true,
  });

  await FacilityModel.create({
    userId: pendingHospUser._id,
    name: "Sterling Care Trauma & Surgical Center",
    facilityType: "HOSPITAL",
    registrationNumber: "GJ-AMD-HOSP-8841",
    verificationStatus: "PENDING",
    address: "Memnagar Drive-In Road, Ahmedabad",
    city: "Ahmedabad",
    latitude: 23.0471,
    longitude: 72.5318,
    phone: "+917940012233",
    emergencyHotline: "+917940012200",
  });

  // 4. Inventory
  const invRecords: Array<Record<string, unknown>> = [];
  for (const fac of [prathamaFacility, svpFacility, civilFacility]) {
    for (const bg of BLOOD_GROUPS) {
      for (const comp of BLOOD_COMPONENTS) {
        const isRare = bg === "AB_NEG" || bg === "O_NEG" || bg === "B_NEG";
        const base =
          String(fac._id) === String(prathamaFacility._id)
            ? isRare
              ? 1
              : 12
            : isRare
              ? 0
              : 5;
        const unitsAvailable = Math.max(0, base + ((bg.length + comp.length) % 4) - 1);
        invRecords.push({
          facilityId: fac._id,
          bloodGroup: bg,
          component: comp,
          unitsAvailable,
          reservedUnits: unitsAvailable > 2 ? 1 : 0,
          lastUpdatedAt: new Date(Date.now() - ((bg.length * 7) % 55) * 60 * 1000),
        });
      }
    }
  }
  await BloodInventoryModel.insertMany(invRecords);

  // 5. Patients
  const patient1 = await UserModel.create({
    email: "patient@bloodconnect.org",
    phone: "+919825011101",
    passwordHash: demoPasswordHash,
    name: "Aarav Mehta (Patient Family)",
    role: "PATIENT",
    language: "en",
    mobileVerified: true,
  });

  const patient2 = await UserModel.create({
    email: "meera@bloodconnect.org",
    phone: "+919825011102",
    passwordHash: demoPasswordHash,
    name: "Meera Patel",
    role: "PATIENT",
    language: "gu",
    mobileVerified: true,
  });

  // 6. Donors
  const donorSeeds = [
    { email: "donor@bloodconnect.org", phone: "+919876500001", name: "Rohan Desai", bloodGroup: "O_POS", lat: 23.0305, lon: 72.5665, area: "Navrangpura (~1.1 km)", permission: true, available: true, paused: false, cooldownDaysAgo: 150, donations: 7, reliability: 97, groupId: neighborhoodGroup._id },
    { email: "priya.donor@bloodconnect.org", phone: "+919876500002", name: "Priya Nair", bloodGroup: "O_NEG", lat: 23.0145, lon: 72.5632, area: "Paldi (~1.0 km)", permission: true, available: true, paused: false, cooldownDaysAgo: 190, donations: 5, reliability: 95, groupId: neighborhoodGroup._id, rareOptIn: true },
    { email: "kunal.donor@bloodconnect.org", phone: "+919876500003", name: "Kunal Trivedi", bloodGroup: "A_POS", lat: 23.0341, lon: 72.5598, area: "University Area (~1.7 km)", permission: true, available: true, paused: false, cooldownDaysAgo: null, donations: 3, reliability: 91, groupId: campusGroup._id },
    { email: "neha.donor@bloodconnect.org", phone: "+919876500004", name: "Neha Joshi", bloodGroup: "B_POS", lat: 23.0272, lon: 72.5875, area: "Lal Darwaja (~1.9 km)", permission: true, available: true, paused: false, cooldownDaysAgo: 140, donations: 4, reliability: 93, groupId: neighborhoodGroup._id },
    { email: "siddharth.donor@bloodconnect.org", phone: "+919876500005", name: "Siddharth Parmar", bloodGroup: "O_POS", lat: 23.0112, lon: 72.5815, area: "Jamalpur (~1.6 km)", permission: true, available: true, paused: false, cooldownDaysAgo: 210, donations: 9, reliability: 98, groupId: neighborhoodGroup._id },
    { email: "ananya.donor@bloodconnect.org", phone: "+919876500006", name: "Ananya Verma", bloodGroup: "O_POS", lat: 23.0488, lon: 72.5515, area: "Memnagar (~3.6 km)", permission: true, available: true, paused: false, cooldownDaysAgo: 135, donations: 2, reliability: 89, groupId: campusGroup._id },
    { email: "vikram.donor@bloodconnect.org", phone: "+919876500007", name: "Vikram Solanki", bloodGroup: "B_NEG", lat: 23.001, lon: 72.548, area: "Vasna (~3.2 km)", permission: true, available: true, paused: false, cooldownDaysAgo: 180, donations: 6, reliability: 94, groupId: neighborhoodGroup._id, rareOptIn: true },
    { email: "isha.donor@bloodconnect.org", phone: "+919876500008", name: "Isha Kulkarni", bloodGroup: "AB_POS", lat: 23.0385, lon: 72.5365, area: "Vastrapur (~3.9 km)", permission: true, available: true, paused: false, cooldownDaysAgo: 165, donations: 4, reliability: 90, groupId: techGroup._id },
    { email: "devansh.donor@bloodconnect.org", phone: "+919876500009", name: "Devansh Modi", bloodGroup: "O_NEG", lat: 23.0125, lon: 72.507, area: "Prahlad Nagar (~6.5 km)", permission: true, available: true, paused: false, cooldownDaysAgo: 200, donations: 8, reliability: 96, groupId: techGroup._id, rareOptIn: true },
    { email: "harsh.donor@bloodconnect.org", phone: "+919876500010", name: "Harshvardhan Jadeja", bloodGroup: "A_NEG", lat: 23.058, lon: 72.521, area: "Thaltej (~6.4 km)", permission: true, available: true, paused: false, cooldownDaysAgo: 120, donations: 5, reliability: 92, groupId: techGroup._id, rareOptIn: true },
    { email: "pooja.donor@bloodconnect.org", phone: "+919876500011", name: "Pooja Chauhan", bloodGroup: "B_POS", lat: 23.0495, lon: 72.634, area: "Bapunagar (~7.2 km)", permission: true, available: true, paused: false, cooldownDaysAgo: 240, donations: 6, reliability: 91, groupId: neighborhoodGroup._id },
    { email: "raj.donor@bloodconnect.org", phone: "+919876500012", name: "Rajdeep Gohil", bloodGroup: "AB_NEG", lat: 23.076, lon: 72.49, area: "Science City / Sola (~10.2 km)", permission: true, available: true, paused: false, cooldownDaysAgo: 160, donations: 3, reliability: 88, groupId: techGroup._id, rareOptIn: true },
    { email: "yash.donor@bloodconnect.org", phone: "+919876500013", name: "Yashwant Rathod", bloodGroup: "O_POS", lat: 22.992, lon: 72.662, area: "Vastral (~10.0 km)", permission: true, available: true, paused: false, cooldownDaysAgo: 110, donations: 5, reliability: 87, groupId: neighborhoodGroup._id },
    { email: "krishna.donor@bloodconnect.org", phone: "+919876500014", name: "Krishna Thakkar", bloodGroup: "O_NEG", lat: 23.025, lon: 72.415, area: "Bopal (~15.9 km)", permission: true, available: true, paused: false, cooldownDaysAgo: 220, donations: 11, reliability: 99, groupId: techGroup._id, rareOptIn: true },
    { email: "privacy.donor@bloodconnect.org", phone: "+919876500015", name: "Manav Bhatt (Location Denied)", bloodGroup: "O_POS", lat: null, lon: null, area: "Ahmedabad (Manual Only)", permission: false, available: true, paused: false, cooldownDaysAgo: 180, donations: 2, reliability: 85, groupId: campusGroup._id },
    { email: "cooldown.donor@bloodconnect.org", phone: "+919876500016", name: "Nikhil Vyas (Recent Donor - Cooldown)", bloodGroup: "O_POS", lat: 23.024, lon: 72.573, area: "Ellisbridge (~0.4 km)", permission: true, available: true, paused: false, cooldownDaysAgo: 35, donations: 4, reliability: 94, groupId: neighborhoodGroup._id },
    { email: "paused.donor@bloodconnect.org", phone: "+919876500017", name: "Sneha Dave (Notifications Paused)", bloodGroup: "A_POS", lat: 23.026, lon: 72.568, area: "Navrangpura (~0.5 km)", permission: true, available: true, paused: true, cooldownDaysAgo: 200, donations: 3, reliability: 90, groupId: campusGroup._id },
  ];

  const createdDonors = [];
  for (const d of donorSeeds) {
    const user = await UserModel.create({
      email: d.email,
      phone: d.phone,
      passwordHash: demoPasswordHash,
      name: d.name,
      role: "DONOR",
      language: "en",
      mobileVerified: true,
    });
    const isFemale =
      d.name.startsWith("Priya") ||
      d.name.startsWith("Neha") ||
      d.name.startsWith("Ananya") ||
      d.name.startsWith("Isha") ||
      d.name.startsWith("Pooja") ||
      d.name.startsWith("Sneha");

    const profile = await DonorProfileModel.create({
      userId: user._id,
      bloodGroup: d.bloodGroup,
      isAvailable: d.available,
      availabilityStartHour: 0,
      availabilityEndHour: 0,
      pausedUntil: d.paused ? new Date(Date.now() + 6 * 3600 * 1000) : null,
      locationPermissionGranted: d.permission,
      latitude: d.lat,
      longitude: d.lon,
      locationUpdatedAt: d.permission ? new Date(Date.now() - 25 * 60 * 1000) : null,
      city: "Ahmedabad",
      area: d.area,
      age: 26,
      gender: isFemale ? "F" : "M",
      weightKg: 66,
      lastDonationDate: d.cooldownDaysAgo
        ? new Date(Date.now() - d.cooldownDaysAgo * 86400 * 1000)
        : null,
      totalVerifiedDonations: d.donations,
      reliabilityScore: d.reliability,
      medicalSelfCheckOk: true,
      rareDonorOptIn: Boolean(d.rareOptIn),
      communityGroupId: d.groupId,
    });
    createdDonors.push({ user, profile });
  }

  // 7. Donation History
  await DonationHistoryModel.insertMany([
    {
      donorId: createdDonors[0].profile._id,
      facilityId: svpFacility._id,
      bloodGroup: "O_POS",
      component: "WHOLE_BLOOD",
      unitsDonated: 1,
      donatedAt: new Date(Date.now() - 150 * 86400 * 1000),
      verifiedByHospital: true,
    },
    {
      donorId: createdDonors[0].profile._id,
      facilityId: prathamaFacility._id,
      bloodGroup: "O_POS",
      component: "PRBC",
      unitsDonated: 1,
      donatedAt: new Date(Date.now() - 270 * 86400 * 1000),
      verifiedByHospital: true,
    },
  ]);

  // 8. Emergency Blood Requests
  const reqActive = await BloodRequestModel.create({
    requestCode: "BC-2026-1041",
    requesterId: patient1._id,
    facilityId: svpFacility._id,
    patientName: "Rameshbhai Patel",
    patientAge: 54,
    bloodGroup: "O_POS",
    component: "PRBC",
    unitsRequired: 2,
    unitsCommitted: 1,
    urgency: "CRITICAL",
    isRareGroup: false,
    medicalDocNote: "Trauma ICU emergency surgery requisition #SVP-8842 (Dr. R. Bhatt)",
    medicalDocRef: "REQ-SVP-8842-VERIFIED.pdf",
    status: "PARTIALLY_FULFILLED",
    currentRadiusStage: 0,
    currentRadiusKm: 2.5,
    responseTimeoutSec: 180,
    trafficMultiplier: 1.25,
    verifiedById: svpUser._id,
    verifiedAt: new Date(Date.now() - 18 * 60 * 1000),
  });

  await DonorMatchModel.insertMany([
    {
      requestId: reqActive._id,
      donorId: createdDonors[4].profile._id,
      radiusStage: 0,
      distanceKm: 1.66,
      estimatedMinutes: 9,
      matchScore: 93.4,
      status: "TRAVELLING",
      notifiedAt: new Date(Date.now() - 16 * 60 * 1000),
      respondedAt: new Date(Date.now() - 13 * 60 * 1000),
      notes: "Departed from Jamalpur, heading to SVP Casualty Gate 2.",
    },
    {
      requestId: reqActive._id,
      donorId: createdDonors[0].profile._id,
      radiusStage: 0,
      distanceKm: 1.04,
      estimatedMinutes: 7,
      matchScore: 95.8,
      status: "NOTIFIED",
      notifiedAt: new Date(Date.now() - 2 * 60 * 1000),
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    },
  ]);

  const reqPending = await BloodRequestModel.create({
    requestCode: "BC-2026-1042",
    requesterId: patient2._id,
    facilityId: civilFacility._id,
    patientName: "Kiranben Solanki",
    patientAge: 38,
    bloodGroup: "O_NEG",
    component: "WHOLE_BLOOD",
    unitsRequired: 2,
    unitsCommitted: 0,
    urgency: "CRITICAL",
    isRareGroup: true,
    medicalDocNote: "Obstetric emergency — Crossmatch requisition #CIV-4410",
    medicalDocRef: "CIV-OBGYN-4410.pdf",
    status: "PENDING_VERIFICATION",
    currentRadiusStage: 0,
    currentRadiusKm: 2.5,
    responseTimeoutSec: 180,
    trafficMultiplier: 1.3,
  });

  await NotificationLogModel.insertMany([
    {
      requestId: reqActive._id,
      recipientUserId: createdDonors[0].user._id,
      channel: "IN_APP",
      title: "URGENT O+ PRBC Needed (1.04 km away)",
      body: "SVP Hospital needs 1 more unit of O+ PRBC. Estimated travel time: 7 min.",
      deliveryStatus: "DELIVERED",
      radiusKm: 2.5,
    },
    {
      requestId: reqActive._id,
      recipientUserId: patient1._id,
      channel: "IN_APP",
      title: "1 of 2 Donors En Route",
      body: "Siddharth Parmar confirmed and is travelling to SVP Hospital (ETA 9 min).",
      deliveryStatus: "DELIVERED",
      radiusKm: 2.5,
    },
    {
      requestId: reqPending._id,
      recipientUserId: civilUser._id,
      channel: "IN_APP",
      title: "Verification Required: Rare O- Request",
      body: "Verify medical requisition CIV-OBGYN-4410 to launch progressive matching.",
      deliveryStatus: "DELIVERED",
    },
  ]);

  // 9. Simulation baseline runs
  const urbanSim = runEmergencySimulation({
    scenarioName: "Urban Critical Multi-Unit (SVP Zone)",
    requestCount: 40,
    donorPoolSize: 180,
    unitsPerRequest: 2,
    trafficMultiplier: 1.25,
    donorAcceptanceRate: 0.42,
    donorCancellationRate: 0.08,
    locationPermissionRate: 0.85,
    targetBloodGroup: "MIXED",
    component: "PRBC",
    seed: 101,
  });

  const rareSim = runEmergencySimulation({
    scenarioName: "Rare Group (O- / AB-) Peak Traffic Stress Test",
    requestCount: 25,
    donorPoolSize: 150,
    unitsPerRequest: 2,
    trafficMultiplier: 1.65,
    donorAcceptanceRate: 0.35,
    donorCancellationRate: 0.12,
    locationPermissionRate: 0.8,
    targetBloodGroup: "O_NEG",
    component: "WHOLE_BLOOD",
    seed: 202,
  });

  await SimulationRunModel.insertMany([
    {
      scenarioName: urbanSim.scenarioName,
      configJson: JSON.stringify({ requestCount: 40, donorPoolSize: 180, unitsPerRequest: 2 }),
      metricsJson: JSON.stringify(urbanSim),
    },
    {
      scenarioName: rareSim.scenarioName,
      configJson: JSON.stringify({ requestCount: 25, donorPoolSize: 150, unitsPerRequest: 2, targetBloodGroup: "O_NEG" }),
      metricsJson: JSON.stringify(rareSim),
    },
  ]);

  await AuditLogModel.create({
    actorUserId: admin._id,
    action: "SYSTEM_SEED_INITIALIZED",
    targetType: "SYSTEM",
    detailsJson: JSON.stringify({
      hospitals: 4,
      donors: createdDonors.length,
      activeRequests: 2,
    }),
  });

  seededReady = true;
  console.log("BloodConnect MongoDB seed complete.");
  return true;
}
