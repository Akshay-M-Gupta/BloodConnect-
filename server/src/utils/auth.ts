import crypto from "crypto";
import { NextFunction, Request, Response } from "express";
import {
  DonorProfileModel,
  FacilityModel,
  UserModel,
  UserRole,
} from "../models/index.js";

export const SESSION_COOKIE_NAME = "bc_session";

function getAuthSecret(): string {
  return process.env.AUTH_SECRET || "bloodconnect-mern-dev-secret-2026";
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, originalHash] = stored.split(":");
  if (!salt || !originalHash) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHash, "hex");
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

interface SessionPayload {
  userId: string;
  role: UserRole;
  exp: number;
}

export function signSessionToken(userId: string, role: UserRole): string {
  const payload: SessionPayload = {
    userId,
    role,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encoded)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!parsed.userId || !parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function isHttpsRequest(req: Request): boolean {
  const proto = req.headers["x-forwarded-proto"];
  return req.secure || proto === "https";
}

export function setSessionCookie(
  req: Request,
  res: Response,
  userId: string,
  role: UserRole
) {
  const token = signSessionToken(userId, role);
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(req),
    path: "/",
    maxAge: 1000 * 60 * 60 * 24 * 7,
  });
}

export interface HydratedUser {
  id: string;
  email: string;
  phone: string;
  name: string;
  role: UserRole;
  language: string;
  mobileVerified: boolean;
  isActive: boolean;
  donorProfile: Record<string, unknown> | null;
  facility: Record<string, unknown> | null;
}

export async function getCurrentUserFromRequest(
  req: Request
): Promise<HydratedUser | null> {
  const token = req.cookies?.[SESSION_COOKIE_NAME];
  if (!token) return null;

  const payload = verifySessionToken(token);
  if (!payload) return null;

  const user = await UserModel.findById(payload.userId).select("-passwordHash");
  if (!user || !user.isActive) return null;

  const [donorProfile, facility] = await Promise.all([
    DonorProfileModel.findOne({ userId: user._id }).populate("communityGroupId"),
    FacilityModel.findOne({ userId: user._id }),
  ]);

  const donorJson = donorProfile ? (donorProfile.toJSON() as Record<string, unknown>) : null;
  if (donorJson && donorJson.communityGroupId && typeof donorJson.communityGroupId === "object") {
    const populated = donorJson.communityGroupId as Record<string, unknown>;
    donorJson.communityGroup = populated;
    donorJson.communityGroupId = populated.id ? String(populated.id) : null;
  }

  return {
    id: String(user._id),
    email: user.email,
    phone: user.phone,
    name: user.name,
    role: user.role as UserRole,
    language: user.language,
    mobileVerified: user.mobileVerified,
    isActive: user.isActive,
    donorProfile: donorJson,
    facility: facility ? facility.toJSON() : null,
  };
}

export function requireRoles(allowedRoles: UserRole[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const user = await getCurrentUserFromRequest(req);
    if (!user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    if (!allowedRoles.includes(user.role)) {
      res.status(403).json({ error: "Forbidden for your role" });
      return;
    }
    (req as Request & { currentUser: HydratedUser }).currentUser = user;
    next();
  };
}
