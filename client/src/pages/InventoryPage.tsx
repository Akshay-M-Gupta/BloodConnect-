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
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="bc-eyebrow">Blood Bank Network</p>
          <h1 className="font-display mt-1 text-2xl sm:text-3xl font-extrabold text-foreground">
            {dict.inventoryTitle}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{dict.inventorySubtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => void loadInventory()}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-4 text-xs font-semibold text-foreground hover:border-indigo-500/40"
        >
          <RefreshCw className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
          Refresh Stock
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="bc-card flex flex-wrap gap-4 p-4">
        <div>
          <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
            Blood Group
          </label>
          <select
            value={selectedGroup}
            onChange={(e) => setSelectedGroup(e.target.value)}
            className="bc-input min-w-[170px]"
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
          <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
            Blood Component
          </label>
          <select
            value={selectedComponent}
            onChange={(e) => setSelectedComponent(e.target.value)}
            className="bc-input min-w-[180px]"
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
        <p className="text-sm text-muted-foreground">Loading verified facility inventory...</p>
      ) : (
        <div className="space-y-6">
          {facilities.map((fac) => {
            const editable = canEditFacility(fac.id);
            return (
              <div key={fac.id} className="bc-card p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                        <Hospital className="h-4.5 w-4.5" />
                      </span>
                      <h2 className="font-display text-lg font-bold text-foreground">
                        {fac.name}
                      </h2>
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        Verified {fac.facilityType.replace("_", " ")}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      {fac.address} •{" "}
                      <span className="font-mono">Reg: {fac.registrationNumber}</span> •
                      Hotline:{" "}
                      <strong className="text-foreground">{fac.emergencyHotline}</strong>
                    </p>
                  </div>
                  {editable && (
                    <span className="shrink-0 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 font-mono text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                      Live Edit Mode Enabled
                    </span>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-border font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                        <th className="py-2.5 pr-4">Blood Group</th>
                        <th className="py-2.5 pr-4">Component</th>
                        <th className="py-2.5 pr-4">Available Units</th>
                        <th className="py-2.5 pr-4">Reserved</th>
                        <th className="py-2.5 pr-4">Last Updated</th>
                        {editable && <th className="py-2.5">Adjust Stock</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70">
                      {fac.inventory.map((row) => {
                        const key = `${fac.id}-${row.bloodGroup}-${row.component}`;
                        return (
                          <tr key={row.id} className="hover:bg-surface-muted/40 transition">
                            <td className="py-2.5 pr-4">
                              <BloodGroupBadge group={row.bloodGroup} />
                            </td>
                            <td className="py-2.5 pr-4 font-mono text-xs font-semibold text-foreground">
                              {row.component.replace("_", " ")}
                            </td>
                            <td className="py-2.5 pr-4">
                              <span
                                className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-xs font-bold ${
                                  row.unitsAvailable === 0
                                    ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                                    : row.unitsAvailable <= 2
                                      ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                                      : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                }`}
                              >
                                {row.unitsAvailable} units
                              </span>
                            </td>
                            <td className="py-2.5 pr-4 font-mono text-xs text-muted-foreground">
                              {row.reservedUnits}
                            </td>
                            <td className="py-2.5 pr-4 text-xs text-muted-foreground">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {new Date(row.lastUpdatedAt).toLocaleString()}
                              </span>
                            </td>
                            {editable && (
                              <td className="py-2.5">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={updatingKey === key || row.unitsAvailable === 0}
                                    onClick={() => void adjustUnits(fac.id, row, -1)}
                                    className="rounded-lg border border-border bg-surface p-1.5 text-foreground hover:border-indigo-500/40 disabled:opacity-40"
                                    aria-label="Decrease units"
                                  >
                                    <Minus className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={updatingKey === key}
                                    onClick={() => void adjustUnits(fac.id, row, 1)}
                                    className="rounded-lg border border-border bg-surface p-1.5 text-foreground hover:border-indigo-500/40 disabled:opacity-40"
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
