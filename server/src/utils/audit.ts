import { AuditLogModel } from "../models/index.js";

export async function recordAuditLog(params: {
  actorUserId?: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  details?: Record<string, unknown>;
}) {
  try {
    await AuditLogModel.create({
      actorUserId: params.actorUserId ?? null,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId ?? null,
      detailsJson: params.details ? JSON.stringify(params.details) : null,
    });
  } catch (err) {
    console.error("Audit log failed:", err);
  }
}
