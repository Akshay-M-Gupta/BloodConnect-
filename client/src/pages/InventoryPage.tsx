import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Clock, Hospital, Minus, Plus, RefreshCw } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import {
  ALL_BLOOD_GROUPS,
  ALL_COMPONENTS,
  BloodGroupCode,
  formatBloodGroup,
} from "@/lib/compatibility";
import { BloodGroupBadge } from "@/components/StatusBadges";

interface InventoryRow {
  id: string;
  bloodGroup: string;
  component: string;
  unitsAvailable: number;
  reservedUnits: number;
  lastUpdatedAt: string;
}

interface FacilityWithInventory {
  id: string;
  name: string;
  facilityType: string;
  registrationNumber: string;
  verificationStatus: string;
  address: string;
  city: string;
  phone: string;
  emergencyHotline: string;
  inventory: InventoryRow[];
}

export function InventoryPage() {
  const { dict, user } = useApp();
  const [facilities, setFacilities] = useState<FacilityWithInventory[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<string>("");
  const [selectedComponent, setSelectedComponent] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadInventory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (selectedGroup) params.set("bloodGroup", selectedGroup);
      if (selectedComponent) params.set("component", selectedComponent);
      const res = await fetch(`/api/inventory?${params.toString()}`, {
        credentials: "include",
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load inventory");
      setFacilities(data.facilities ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load inventory");
    } finally {
      setLoading(false);
    }
  }, [selectedGroup, selectedComponent]);

  useEffect(() => {
    void loadInventory();
  }, [loadInventory]);

  const canEditFacility = (facilityId: string) => {
    if (!user) return false;
    if (user.role === "ADMIN") return true;
    return (
      (user.role === "HOSPITAL" || user.role === "BLOOD_BANK") &&
      user.facility?.id === facilityId
    );
  };

  const adjustUnits = async (facilityId: string, row: InventoryRow, delta: number) => {
    const key = `${facilityId}-${row.bloodGroup}-${row.component}`;
    setUpdatingKey(key);
    setError(null);
    try {
      const res = await fetch("/api/inventory", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          facilityId,
          bloodGroup: row.bloodGroup,
          component: row.component,
          unitsAvailable: Math.max(0, row.unitsAvailable + delta),
          reservedUnits: row.reservedUnits,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update inventory");
      await loadInventory();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update inventory");
    } finally {
      setUpdatingKey(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{dict.inventoryTitle}</h1>
          <p className="mt-1 text-sm text-slate-600">{dict.inventorySubtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => void loadInventory()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Stock
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          {error}
        </div>
      )}

      <div className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
            Blood Group
          </label>
          <select
            value={selectedGroup}
            onChange={(e) => setSelectedGroup(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All Blood Groups</option>
            {ALL_BLOOD_GROUPS.map((bg) => (
              <option key={bg} value={bg}>
                {formatBloodGroup(bg as BloodGroupCode)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
            Blood Component
          </label>
          <select
            value={selectedComponent}
            onChange={(e) => setSelectedComponent(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All Components</option>
            {ALL_COMPONENTS.map((comp) => (
              <option key={comp} value={comp}>
                {comp.replace("_", " ")}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading verified facility inventory...</p>
      ) : (
        <div className="space-y-6">
          {facilities.map((fac) => {
            const editable = canEditFacility(fac.id);
            return (
              <div
                key={fac.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Hospital className="h-5 w-5 text-red-600" />
                      <h2 className="text-lg font-bold text-slate-900">{fac.name}</h2>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                        <CheckCircle2 className="h-3 w-3" />
                        Verified {fac.facilityType.replace("_", " ")}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {fac.address} • Reg: {fac.registrationNumber} • Hotline:{" "}
                      <strong className="text-slate-700">{fac.emergencyHotline}</strong>
                    </p>
                  </div>
                  {editable && (
                    <span className="rounded-lg bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-800 ring-1 ring-sky-200">
                      Live Edit Mode Enabled
                    </span>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                        <th className="py-2 pr-4">Blood Group</th>
                        <th className="py-2 pr-4">Component</th>
                        <th className="py-2 pr-4">Available Units</th>
                        <th className="py-2 pr-4">Reserved</th>
                        <th className="py-2 pr-4">Last Updated</th>
                        {editable && <th className="py-2">Adjust Stock</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {fac.inventory.map((row) => {
                        const key = `${fac.id}-${row.bloodGroup}-${row.component}`;
                        return (
                          <tr key={row.id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 pr-4">
                              <BloodGroupBadge group={row.bloodGroup} />
                            </td>
                            <td className="py-2.5 pr-4 text-xs font-semibold text-slate-700">
                              {row.component.replace("_", " ")}
                            </td>
                            <td className="py-2.5 pr-4">
                              <span
                                className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-bold ${
                                  row.unitsAvailable === 0
                                    ? "bg-rose-100 text-rose-800"
                                    : row.unitsAvailable <= 2
                                      ? "bg-amber-100 text-amber-800"
                                      : "bg-emerald-100 text-emerald-800"
                                }`}
                              >
                                {row.unitsAvailable} units
                              </span>
                            </td>
                            <td className="py-2.5 pr-4 text-xs text-slate-600">
                              {row.reservedUnits}
                            </td>
                            <td className="py-2.5 pr-4 text-xs text-slate-500">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {new Date(row.lastUpdatedAt).toLocaleString()}
                              </span>
                            </td>
                            {editable && (
                              <td className="py-2.5">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={updatingKey === key || row.unitsAvailable === 0}
                                    onClick={() => void adjustUnits(fac.id, row, -1)}
                                    className="rounded border border-slate-300 p-1 hover:bg-slate-100 disabled:opacity-40"
                                    aria-label="Decrease units"
                                  >
                                    <Minus className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={updatingKey === key}
                                    onClick={() => void adjustUnits(fac.id, row, 1)}
                                    className="rounded border border-slate-300 p-1 hover:bg-slate-100 disabled:opacity-40"
                                    aria-label="Increase units"
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
