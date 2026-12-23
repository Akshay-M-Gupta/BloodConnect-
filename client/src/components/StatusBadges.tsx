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
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold tracking-wide ${
        rare
          ? "bg-purple-100 text-purple-800 ring-1 ring-purple-300"
          : "bg-red-100 text-red-800 ring-1 ring-red-300"
      }`}
    >
      {label}
      {rare && <span className="text-[10px] font-semibold uppercase">Rare</span>}
    </span>
  );
}

const REQUEST_STATUS_STYLES: Record<string, string> = {
  PENDING_VERIFICATION: "bg-amber-100 text-amber-800 ring-amber-300",
  SEARCHING_DONORS: "bg-sky-100 text-sky-800 ring-sky-300",
  PARTIALLY_FULFILLED: "bg-indigo-100 text-indigo-800 ring-indigo-300",
  AWAITING_ADDITIONAL_DONORS: "bg-orange-100 text-orange-800 ring-orange-300",
  IN_PROGRESS: "bg-blue-100 text-blue-800 ring-blue-300",
  FULFILLED: "bg-emerald-100 text-emerald-800 ring-emerald-300",
  ESCALATED: "bg-rose-100 text-rose-900 ring-rose-400",
  CANCELLED: "bg-slate-100 text-slate-600 ring-slate-300",
};

export function RequestStatusBadge({ status }: { status: string }) {
  const cls =
    REQUEST_STATUS_STYLES[status] ?? "bg-slate-100 text-slate-700 ring-slate-300";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${cls}`}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

const MATCH_STATUS_STYLES: Record<string, string> = {
  NOTIFIED: "bg-amber-100 text-amber-800",
  ACCEPTED: "bg-sky-100 text-sky-800",
  PREPARING: "bg-indigo-100 text-indigo-800",
  TRAVELLING: "bg-blue-100 text-blue-800",
  ARRIVED: "bg-teal-100 text-teal-800",
  COMPLETED: "bg-emerald-100 text-emerald-800",
  DECLINED: "bg-slate-100 text-slate-600",
  SKIPPED_LOCATION_DENIED: "bg-zinc-100 text-zinc-600",
  TIMED_OUT: "bg-orange-100 text-orange-800",
  CANCELLED: "bg-rose-100 text-rose-700",
};

export function MatchStatusBadge({ status }: { status: string }) {
  const cls = MATCH_STATUS_STYLES[status] ?? "bg-slate-100 text-slate-700";
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ${cls}`}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

export function UrgencyBadge({ urgency }: { urgency: string }) {
  const cls =
    urgency === "CRITICAL"
      ? "bg-red-600 text-white"
      : urgency === "HIGH"
        ? "bg-orange-500 text-white"
        : "bg-slate-600 text-white";
  return (
    <span
      className={`inline-flex items-center rounded px-2 py-0.5 text-[11px] font-bold uppercase ${cls}`}
    >
      {urgency}
    </span>
  );
}
