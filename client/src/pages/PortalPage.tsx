import { Link } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { PatientPortal } from "@/components/portals/PatientPortal";
import { DonorPortal } from "@/components/portals/DonorPortal";
import { HospitalPortal } from "@/components/portals/HospitalPortal";
import { AdminPortal } from "@/components/portals/AdminPortal";

export function PortalPage() {
  const { user, loading, dict } = useApp();

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 text-sm text-muted-foreground">
        Loading your role portal...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center space-y-4">
        <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h1 className="font-display text-2xl font-extrabold text-foreground">
          Role-Based Portal Access
        </h1>
        <p className="text-sm text-muted-foreground">
          Sign in or select one of the instant evaluation roles (Patient, Donor, Hospital, Blood Bank, or Admin) to manage emergencies.
        </p>
        <Link
          to="/login"
          className="inline-flex h-11 items-center rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white shadow-sm shadow-indigo-500/25 hover:bg-indigo-500"
        >
          Go to Sign In / Role Switcher
        </Link>
      </div>
    );
  }

  const roleTitle =
    user.role === "PATIENT"
      ? dict.rolePatient
      : user.role === "DONOR"
        ? dict.roleDonor
        : user.role === "HOSPITAL"
          ? dict.roleHospital
          : user.role === "BLOOD_BANK"
            ? dict.roleBloodBank
            : dict.roleAdmin;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-5">
        <div>
          <span className="bc-eyebrow">{roleTitle} Workspace</span>
          <h1 className="font-display mt-1 text-2xl sm:text-3xl font-extrabold text-foreground">
            Welcome, {user.name}
          </h1>
        </div>
        <Link
          to="/login"
          className="inline-flex h-9 items-center rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold text-foreground hover:border-indigo-500/40"
        >
          Switch Evaluation Role
        </Link>
      </div>

      {user.role === "PATIENT" && <PatientPortal />}
      {user.role === "DONOR" && <DonorPortal />}
      {(user.role === "HOSPITAL" || user.role === "BLOOD_BANK") && <HospitalPortal />}
      {user.role === "ADMIN" && <AdminPortal />}
    </div>
  );
}
