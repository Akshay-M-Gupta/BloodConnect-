import {
  BloodGroupCode,
  formatBloodGroup,
  isRareBloodGroup,
} from "@/lib/compatibility";

export function BloodGroupBadge({ group }: { group: string }) {
  const label = formatBloodGroup(group as BloodGroupCode);
  const rare = isRareBloodGroup(group as BloodGroupCode);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-xs font-bold tracking-wide ring-1 ${
        rare
          ? "bg-indigo-500/12 text-indigo-700 ring-indigo-500/30 dark:text-indigo-300"
          : "bg-rose-500/12 text-rose-700 ring-rose-500/30 dark:text-rose-300"
      }`}
    >
      {label}
      {rare && <span className="text-[10px] font-semibold uppercase">Rare</span>}
    </span>
  );
}

const REQUEST_STATUS_STYLES: Record<string, string> = {
  PENDING_VERIFICATION:
    "bg-amber-500/12 text-amber-800 ring-amber-500/30 dark:text-amber-300",
  SEARCHING_DONORS:
    "bg-sky-500/12 text-sky-800 ring-sky-500/30 dark:text-sky-300",
  PARTIALLY_FULFILLED:
    "bg-indigo-500/12 text-indigo-700 ring-indigo-500/30 dark:text-indigo-300",
  AWAITING_ADDITIONAL_DONORS:
    "bg-orange-500/12 text-orange-800 ring-orange-500/30 dark:text-orange-300",
  IN_PROGRESS:
    "bg-blue-500/12 text-blue-800 ring-blue-500/30 dark:text-blue-300",
  FULFILLED:
    "bg-emerald-500/12 text-emerald-700 ring-emerald-500/30 dark:text-emerald-300",
  ESCALATED:
    "bg-rose-500/15 text-rose-800 ring-rose-500/40 dark:text-rose-300",
  CANCELLED:
    "bg-surface-muted text-muted-foreground ring-border",
};

export function RequestStatusBadge({ status }: { status: string }) {
  const cls =
    REQUEST_STATUS_STYLES[status] ??
    "bg-surface-muted text-muted-foreground ring-border";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ring-1 ${cls}`}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

const MATCH_STATUS_STYLES: Record<string, string> = {
  NOTIFIED: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  ACCEPTED: "bg-sky-500/15 text-sky-800 dark:text-sky-300",
  PREPARING: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300",
  TRAVELLING: "bg-blue-500/15 text-blue-800 dark:text-blue-300",
  ARRIVED: "bg-teal-500/15 text-teal-800 dark:text-teal-300",
  COMPLETED: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  DECLINED: "bg-surface-muted text-muted-foreground",
  SKIPPED_LOCATION_DENIED: "bg-surface-muted text-muted-foreground",
  TIMED_OUT: "bg-orange-500/15 text-orange-800 dark:text-orange-300",
  CANCELLED: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
};

export function MatchStatusBadge({ status }: { status: string }) {
  const cls = MATCH_STATUS_STYLES[status] ?? "bg-surface-muted text-muted-foreground";
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${cls}`}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

export function UrgencyBadge({ urgency }: { urgency: string }) {
  const cls =
    urgency === "CRITICAL"
      ? "bg-rose-600 text-white shadow-2xs shadow-rose-500/25"
      : urgency === "HIGH"
        ? "bg-amber-500 text-white"
        : "bg-slate-600 text-white";
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${cls}`}
    >
      {urgency}
    </span>
  );
}
