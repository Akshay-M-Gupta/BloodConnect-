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
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 text-sm text-slate-500">
        Loading your role portal...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-4">
        <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Role-Based Portal Access
        </h1>
        <p className="text-sm text-slate-600">
          Sign in or select one of the instant evaluation roles (Patient, Donor, Hospital, Blood Bank, or Admin) to manage emergencies.
        </p>
        <Link
          to="/login"
          className="inline-flex items-center rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700"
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
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-red-600">
            {roleTitle} Workspace
          </span>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Welcome, {user.name}
          </h1>
        </div>
        <Link
          to="/login"
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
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
