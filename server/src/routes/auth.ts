import { Router } from "express";
import {
  BLOOD_GROUPS,
  DonorProfileModel,
  FacilityModel,
  NotificationLogModel,
  USER_ROLES,
  UserModel,
  UserRole,
} from "../models/index.js";
import {
  getCurrentUserFromRequest,
  hashPassword,
  isHttpsRequest,
  SESSION_COOKIE_NAME,
  setSessionCookie,
  verifyPassword,
} from "../utils/auth.js";
import { recordAuditLog } from "../utils/audit.js";

const router = Router();

router.get("/session", async (req, res) => {
  const user = await getCurrentUserFromRequest(req);
  if (!user) {
    res.json({ user: null, notifications: [] });
    return;
  }

  const notifications = await NotificationLogModel.find({
    recipientUserId: user.id,
  })
    .sort({ createdAt: -1 })
    .limit(15);

  res.json({
    user,
    notifications: notifications.map((n) => n.toJSON()),
  });
});

router.post("/session", async (req, res) => {
  try {
    const { mode } = req.body as { mode: string };

    if (mode === "language") {
      const user = await getCurrentUserFromRequest(req);
      if (!user) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }
      const lang = ["en", "hi", "gu"].includes(req.body.language)
        ? req.body.language
        : "en";
      await UserModel.findByIdAndUpdate(user.id, { language: lang });
      res.json({ ok: true, language: lang });
      return;
    }

    if (mode === "verify_mobile") {
      const user = await getCurrentUserFromRequest(req);
      if (!user) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }
      const otp = String(req.body.otp ?? "").trim();
      if (otp.length < 4) {
        res.status(400).json({ error: "Enter a valid OTP code (e.g., 123456)" });
        return;
      }
      await UserModel.findByIdAndUpdate(user.id, { mobileVerified: true });
      await recordAuditLog({
        actorUserId: user.id,
        action: "MOBILE_OTP_VERIFIED",
        targetType: "User",
        targetId: user.id,
      });
      res.json({ ok: true, mobileVerified: true });
      return;
    }

    if (mode === "demo") {
      const email = String(req.body.email ?? "").trim().toLowerCase();
      const user = await UserModel.findOne({ email });
      if (!user || !user.isActive) {
        res.status(404).json({ error: "Demo account not found" });
        return;
      }
      setSessionCookie(req, res, String(user._id), user.role as UserRole);
      await recordAuditLog({
        actorUserId: String(user._id),
        action: "DEMO_ROLE_LOGIN",
        targetType: "User",
        targetId: String(user._id),
        details: { role: user.role },
      });
      res.json({ ok: true, role: user.role });
      return;
    }

    if (mode === "login") {
      const email = String(req.body.email ?? "").trim().toLowerCase();
      const password = String(req.body.password ?? "");
      const user = await UserModel.findOne({ email });
      if (!user || !verifyPassword(password, user.passwordHash)) {
        res.status(401).json({ error: "Invalid email or password" });
        return;
      }
      if (!user.isActive) {
        res.status(403).json({ error: "Account disabled by administrator" });
        return;
      }
      setSessionCookie(req, res, String(user._id), user.role as UserRole);
      await recordAuditLog({
        actorUserId: String(user._id),
        action: "USER_LOGIN",
        targetType: "User",
        targetId: String(user._id),
      });
      res.json({ ok: true, role: user.role });
      return;
    }

    if (mode === "register") {
      const email = String(req.body.email ?? "").trim().toLowerCase();
      const phone = String(req.body.phone ?? "").trim();
      const name = String(req.body.name ?? "").trim();
      const password = String(req.body.password ?? "");
      const role = (String(req.body.role || "PATIENT") as UserRole);

      if (!email || !email.includes("@") || !phone || !name || password.length < 6) {
        res.status(400).json({
          error: "Valid name, email, phone, and password (min 6 chars) are required",
        });
        return;
      }
      if (role === "ADMIN") {
        res.status(403).json({ error: "Admin accounts cannot be self-registered" });
        return;
      }
      if (!USER_ROLES.includes(role)) {
        res.status(400).json({ error: "Unsupported account role" });
        return;
      }

      const bloodGroup = String(req.body.bloodGroup || "O_POS");
      if (
        role === "DONOR" &&
        !BLOOD_GROUPS.includes(bloodGroup as (typeof BLOOD_GROUPS)[number])
      ) {
        res.status(400).json({ error: "Invalid blood group" });
        return;
      }

      const ageNum = Number(req.body.age ?? 25);
      const weightNum = Number(req.body.weightKg ?? 65);
      const latRaw =
        req.body.latitude !== null && req.body.latitude !== undefined && req.body.latitude !== ""
          ? Number(req.body.latitude)
          : null;
      const lonRaw =
        req.body.longitude !== null && req.body.longitude !== undefined && req.body.longitude !== ""
          ? Number(req.body.longitude)
          : null;

      if (
        !Number.isFinite(ageNum) ||
        !Number.isFinite(weightNum) ||
        (latRaw !== null && (!Number.isFinite(latRaw) || latRaw < -90 || latRaw > 90)) ||
        (lonRaw !== null && (!Number.isFinite(lonRaw) || lonRaw < -180 || lonRaw > 180))
      ) {
        res.status(400).json({ error: "Invalid numeric registration fields" });
        return;
      }

      const existing = await UserModel.findOne({ $or: [{ email }, { phone }] });
      if (existing) {
        res.status(409).json({ error: "Email or phone number is already registered" });
        return;
      }

      const lang = ["en", "hi", "gu"].includes(String(req.body.language))
        ? String(req.body.language)
        : "en";

      const created = await UserModel.create({
        email,
        phone,
        name,
        passwordHash: hashPassword(password),
        role,
        language: lang,
        mobileVerified: false,
      });

      if (role === "DONOR") {
        const consent = Boolean(req.body.locationPermissionGranted);
        await DonorProfileModel.create({
          userId: created._id,
          bloodGroup,
          city: String(req.body.city || "Ahmedabad"),
          area: String(req.body.area || "Navrangpura"),
          age: Math.min(100, Math.max(18, Math.round(ageNum))),
          gender: req.body.gender === "F" ? "F" : "M",
          weightKg: Math.min(250, Math.max(30, Math.round(weightNum))),
          locationPermissionGranted: consent,
          latitude: consent ? latRaw : null,
          longitude: consent ? lonRaw : null,
          locationUpdatedAt: consent && latRaw !== null && lonRaw !== null ? new Date() : null,
        });
      }

      if (role === "HOSPITAL" || role === "BLOOD_BANK") {
        await FacilityModel.create({
          userId: created._id,
          name: String(req.body.facilityName || name),
          facilityType: role === "BLOOD_BANK" ? "BLOOD_BANK" : "HOSPITAL",
          registrationNumber: String(
            req.body.registrationNumber || `GJ-REG-${Date.now().toString().slice(-6)}`
          ),
          verificationStatus: "PENDING",
          address: String(req.body.address || "Ahmedabad, Gujarat"),
          city: String(req.body.city || "Ahmedabad"),
          latitude: latRaw ?? 23.0225,
          longitude: lonRaw ?? 72.5714,
          phone,
          emergencyHotline: phone,
        });
      }

      setSessionCookie(req, res, String(created._id), created.role as UserRole);
      await recordAuditLog({
        actorUserId: String(created._id),
        action: "USER_REGISTERED",
        targetType: "User",
        targetId: String(created._id),
        details: { role },
      });

      res.status(201).json({ ok: true, role: created.role });
      return;
    }

    res.status(400).json({ error: "Unsupported auth mode" });
  } catch (err) {
    console.error("Auth error:", err);
    res.status(500).json({ error: "Authentication failed" });
  }
});

router.delete("/session", (req, res) => {
  res.clearCookie(SESSION_COOKIE_NAME, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(req),
  });
  res.json({ ok: true });
});

export default router;
