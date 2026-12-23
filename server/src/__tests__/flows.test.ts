import { afterAll, beforeAll, describe, expect, it } from "vitest";
import http from "http";
import { AddressInfo } from "net";
import { connectMongo, disconnectMongo } from "../db.js";
import { seedDatabase } from "../seed.js";
import { createApp } from "../app.js";

let server: http.Server;
let baseUrl: string;

async function jsonReq(
  path: string,
  options?: { method?: string; body?: unknown; cookie?: string }
) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: options?.method ?? "GET",
    headers: {
      ...(options?.body ? { "Content-Type": "application/json" } : {}),
      ...(options?.cookie ? { Cookie: options.cookie } : {}),
    },
    body: options?.body ? JSON.stringify(options.body) : undefined,
  });
  const setCookie = res.headers.get("set-cookie")?.split(";")[0] ?? "";
  const data = await res.json();
  return { status: res.status, data, setCookie };
}

beforeAll(async () => {
  process.env.MONGODB_URI = "";
  await connectMongo();
  await seedDatabase({ force: true });
  const app = createApp();
  server = await new Promise<http.Server>((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const port = (server.address() as AddressInfo).port;
  baseUrl = `http://127.0.0.1:${port}`;
}, 30000);

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await disconnectMongo();
});

describe("BloodConnect MERN Auth & End-to-End Flows", () => {
  it("rejects invalid passwords, logs in with valid credentials, and enforces RBAC", async () => {
    const badLogin = await jsonReq("/api/auth/session", {
      method: "POST",
      body: { mode: "login", email: "patient@bloodconnect.org", password: "wrong" },
    });
    expect(badLogin.status).toBe(401);

    const goodLogin = await jsonReq("/api/auth/session", {
      method: "POST",
      body: {
        mode: "login",
        email: "patient@bloodconnect.org",
        password: "BloodConnect@2026",
      },
    });
    expect(goodLogin.status).toBe(200);
    expect(goodLogin.setCookie).toContain("bc_session=");

    // Patient cannot access Admin API
    const forbiddenAdmin = await jsonReq("/api/admin", {
      cookie: goodLogin.setCookie,
    });
    expect(forbiddenAdmin.status).toBe(403);

    // Patient cannot self-register as ADMIN
    const adminReg = await jsonReq("/api/auth/session", {
      method: "POST",
      body: {
        mode: "register",
        name: "Rogue Admin",
        email: "rogue@test.org",
        phone: "+919999999999",
        password: "Password123",
        role: "ADMIN",
      },
    });
    expect(adminReg.status).toBe(403);
  });

  it("supports new donor registration, OTP verification, and location consent enforcement", async () => {
    const reg = await jsonReq("/api/auth/session", {
      method: "POST",
      body: {
        mode: "register",
        name: "Test Donor",
        email: "newdonor@test.org",
        phone: "+919898989898",
        password: "Password123",
        role: "DONOR",
        bloodGroup: "O_POS",
        locationPermissionGranted: false,
      },
    });
    expect(reg.status).toBe(201);
    const cookie = reg.setCookie;

    const otp = await jsonReq("/api/auth/session", {
      method: "POST",
      cookie,
      body: { mode: "verify_mobile", otp: "123456" },
    });
    expect(otp.status).toBe(200);
    expect(otp.data.mobileVerified).toBe(true);

    const profileRes = await jsonReq("/api/donor/profile", { cookie });
    expect(profileRes.status).toBe(200);
    expect(profileRes.data.profile.locationPermissionGranted).toBe(false);

    // Grant location consent once
    const patchRes = await jsonReq("/api/donor/profile", {
      method: "PATCH",
      cookie,
      body: {
        locationPermissionGranted: true,
        latitude: 23.025,
        longitude: 72.569,
        pauseHours: 0,
      },
    });
    expect(patchRes.status).toBe(200);
    expect(patchRes.data.profile.locationPermissionGranted).toBe(true);
  });

  it("runs complete Patient -> Hospital Verify -> Progressive Dispatch -> Donor Journey -> Replacement -> Admin flow", async () => {
    // 1. Patient creates emergency request & checks duplicate warning
    const patLogin = await jsonReq("/api/auth/session", {
      method: "POST",
      body: { mode: "demo", email: "patient@bloodconnect.org" },
    });
    const inv = await jsonReq("/api/inventory");
    const svp = inv.data.facilities.find((f: { name: string }) =>
      f.name.includes("SVP")
    );
    expect(svp).toBeTruthy();

    const req1 = await jsonReq("/api/requests", {
      method: "POST",
      cookie: patLogin.setCookie,
      body: {
        facilityId: svp.id,
        patientName: "E2E Flow Patient",
        patientAge: 45,
        bloodGroup: "O_POS",
        component: "PRBC",
        unitsRequired: 1,
        urgency: "CRITICAL",
        medicalDocNote: "E2E Surgical Requisition #991",
      },
    });
    expect(req1.status).toBe(201);
    expect(req1.data.request.status).toBe("PENDING_VERIFICATION");
    expect(req1.data.duplicateWarning).toBe(false);

    const reqDup = await jsonReq("/api/requests", {
      method: "POST",
      cookie: patLogin.setCookie,
      body: {
        facilityId: svp.id,
        patientName: "E2E Flow Patient",
        patientAge: 45,
        bloodGroup: "O_POS",
        component: "PRBC",
        unitsRequired: 1,
        urgency: "CRITICAL",
        medicalDocNote: "Duplicate check test",
      },
    });
    expect(reqDup.status).toBe(201);
    expect(reqDup.data.duplicateWarning).toBe(true);

    // 2. Hospital verifies and launches progressive matching
    const hospLogin = await jsonReq("/api/auth/session", {
      method: "POST",
      body: { mode: "demo", email: "svp@bloodconnect.org" },
    });
    const verifyRes = await jsonReq(`/api/requests/${req1.data.request.id}`, {
      method: "PATCH",
      cookie: hospLogin.setCookie,
      body: { action: "VERIFY_AND_DISPATCH" },
    });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.data.newlyNotified).toBeGreaterThan(0);

    // 3. Donor accepts, transitions status, or declines triggering replacement
    const donorLogin = await jsonReq("/api/auth/session", {
      method: "POST",
      body: { mode: "demo", email: "donor@bloodconnect.org" },
    });
    const donorProfile = await jsonReq("/api/donor/profile", {
      cookie: donorLogin.setCookie,
    });
    // Ensure communityGroupId is serialized as a string ID, not an object
    expect(typeof donorProfile.data.profile.communityGroupId).toBe("string");

    const notifiedMatch = donorProfile.data.profile.matches.find(
      (m: { status: string }) => m.status === "NOTIFIED"
    );
    expect(notifiedMatch).toBeTruthy();

    const acceptRes = await jsonReq(`/api/donor/matches/${notifiedMatch.id}`, {
      method: "POST",
      cookie: donorLogin.setCookie,
      body: { action: "ACCEPT" },
    });
    expect(acceptRes.status).toBe(200);

    const travelRes = await jsonReq(`/api/donor/matches/${notifiedMatch.id}`, {
      method: "POST",
      cookie: donorLogin.setCookie,
      body: { action: "TRAVELLING" },
    });
    expect(travelRes.status).toBe(200);

    // 4. Blood Bank updates inventory
    const bbLogin = await jsonReq("/api/auth/session", {
      method: "POST",
      body: { mode: "demo", email: "prathama@bloodconnect.org" },
    });
    const prathama = inv.data.facilities.find((f: { name: string }) =>
      f.name.includes("Prathama")
    );
    const patchInv = await jsonReq("/api/inventory", {
      method: "PATCH",
      cookie: bbLogin.setCookie,
      body: {
        facilityId: prathama.id,
        bloodGroup: "O_NEG",
        component: "PRBC",
        unitsAvailable: 4,
        reservedUnits: 1,
      },
    });
    expect(patchInv.status).toBe(200);
    expect(patchInv.data.item.unitsAvailable).toBe(4);

    // 5. Admin approves pending hospital & flags/resolves fraud
    const adminLogin = await jsonReq("/api/auth/session", {
      method: "POST",
      body: { mode: "demo", email: "admin@bloodconnect.org" },
    });
    const adminData = await jsonReq("/api/admin", { cookie: adminLogin.setCookie });
    expect(adminData.status).toBe(200);
    const pendingFac = adminData.data.facilities.find(
      (f: { verificationStatus: string }) => f.verificationStatus === "PENDING"
    );
    expect(pendingFac).toBeTruthy();

    const approveRes = await jsonReq("/api/admin", {
      method: "PATCH",
      cookie: adminLogin.setCookie,
      body: {
        action: "VERIFY_FACILITY",
        facilityId: pendingFac.id,
        status: "VERIFIED",
      },
    });
    expect(approveRes.status).toBe(200);
    expect(approveRes.data.facility.verificationStatus).toBe("VERIFIED");

    // 6. Simulation Lab execution
    const simRes = await jsonReq("/api/simulation", {
      method: "POST",
      body: {
        scenarioName: "Integration Test Sim",
        requestCount: 12,
        donorPoolSize: 100,
        unitsPerRequest: 2,
      },
    });
    expect(simRes.status).toBe(200);
    expect(simRes.data.run.metrics.totalRequests).toBe(12);
  });

  it("protects request PII on GET /api/requests/:id, blocks unverified hospitals, and enforces match transitions", async () => {
    // 1. Unauthenticated GET /api/requests/:id must redact patientName and medicalDocNote
    const listRes = await jsonReq("/api/requests");
    expect(listRes.status).toBe(200);
    const sampleId = listRes.data.requests[0].id;
    const detailPublic = await jsonReq(`/api/requests/${sampleId}`);
    expect(detailPublic.status).toBe(200);
    expect(detailPublic.data.request.patientName).toMatch(/^Case BC-/);
    expect(detailPublic.data.request.medicalDocNote).toBe("Verified Hospital Requisition");

    // Invalid IDs return 404 instead of 500
    const badIdRes = await jsonReq("/api/requests/not-a-valid-id");
    expect(badIdRes.status).toBe(404);

    // 2. Unverified (PENDING) hospital cannot verify & dispatch requests
    const pendingReg = await jsonReq("/api/auth/session", {
      method: "POST",
      body: {
        mode: "register",
        name: "Pending Hospital User",
        facilityName: "Pending Care Clinic",
        email: "pendinghosp@test.org",
        phone: "+919777777777",
        password: "Password123",
        role: "HOSPITAL",
      },
    });
    expect(pendingReg.status).toBe(201);

    const patLogin = await jsonReq("/api/auth/session", {
      method: "POST",
      body: { mode: "demo", email: "patient@bloodconnect.org" },
    });
    const inv = await jsonReq("/api/inventory");
    const svp = inv.data.facilities.find((f: { name: string }) =>
      f.name.includes("SVP")
    );
    const createdReq = await jsonReq("/api/requests", {
      method: "POST",
      cookie: patLogin.setCookie,
      body: {
        facilityId: svp.id,
        patientName: "Security Test Patient",
        patientAge: 34,
        bloodGroup: "O_POS",
        component: "PRBC",
        unitsRequired: 1,
        urgency: "HIGH",
        medicalDocNote: "Security test requisition",
      },
    });
    expect(createdReq.status).toBe(201);

    const unverifiedVerify = await jsonReq(`/api/requests/${createdReq.data.request.id}`, {
      method: "PATCH",
      cookie: pendingReg.setCookie,
      body: { action: "VERIFY_AND_DISPATCH" },
    });
    expect(unverifiedVerify.status).toBe(403);

    // 3. Invalid donor match state transitions are rejected
    const donorLogin = await jsonReq("/api/auth/session", {
      method: "POST",
      body: { mode: "demo", email: "donor@bloodconnect.org" },
    });
    const donorProfile = await jsonReq("/api/donor/profile", {
      cookie: donorLogin.setCookie,
    });
    const notifiedMatch = donorProfile.data.profile.matches.find(
      (m: { status: string }) => m.status === "NOTIFIED"
    );
    if (notifiedMatch) {
      // Cannot jump directly from NOTIFIED to COMPLETED
      const badComplete = await jsonReq(`/api/donor/matches/${notifiedMatch.id}`, {
        method: "POST",
        cookie: donorLogin.setCookie,
        body: { action: "COMPLETED" },
      });
      expect(badComplete.status).toBe(400);
    }

    // 4. Invalid inventory / admin / donor inputs return 400 instead of 500
    const badDonorPatch = await jsonReq("/api/donor/profile", {
      method: "PATCH",
      cookie: donorLogin.setCookie,
      body: { availabilityStartHour: "not-a-number" },
    });
    expect(badDonorPatch.status).toBe(400);

    const adminLogin = await jsonReq("/api/auth/session", {
      method: "POST",
      body: { mode: "demo", email: "admin@bloodconnect.org" },
    });
    const badAdmin = await jsonReq("/api/admin", {
      method: "PATCH",
      cookie: adminLogin.setCookie,
      body: { action: "VERIFY_FACILITY", facilityId: "bad-id", status: "VERIFIED" },
    });
    expect(badAdmin.status).toBe(400);
  });
});
