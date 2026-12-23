import { RADIUS_STAGES_KM } from "@/lib/geo";
import { formatBloodGroup, BloodGroupCode } from "@/lib/compatibility";

interface RadarDonorPoint {
  id: string;
  bloodGroup: string;
  isAvailable: boolean;
  latitude: number | null;
  longitude: number | null;
  area?: string;
  status?: string;
}

interface RadiusRadarMapProps {
  centerLat: number;
  centerLon: number;
  hospitalName: string;
  activeRadiusKm: number;
  donors: RadarDonorPoint[];
}

export function RadiusRadarMap({
  centerLat,
  centerLon,
  hospitalName,
  activeRadiusKm,
  donors,
}: RadiusRadarMapProps) {
  const size = 340;
  const cx = size / 2;
  const cy = size / 2;
  const maxViewKm = 22;
  const maxPxRadius = 148;

  const projectPoint = (lat: number, lon: number) => {
    const dLatKm = (lat - centerLat) * 111;
    const dLonKm = (lon - centerLon) * 111 * Math.cos((centerLat * Math.PI) / 180);
    const scale = maxPxRadius / maxViewKm;
    const x = cx + dLonKm * scale;
    const y = cy - dLatKm * scale;
    const dx = x - cx;
    const dy = y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxPxRadius) {
      return {
        x: cx + (dx / dist) * (maxPxRadius - 4),
        y: cy + (dy / dist) * (maxPxRadius - 4),
      };
    }
    return { x, y };
  };

  const displayRings = RADIUS_STAGES_KM.filter((r) => r <= 20);

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0b1120] p-5 text-slate-50 shadow-sm">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-indigo-400">
            Progressive Radius Radar
          </p>
          <p className="font-display text-sm font-bold text-slate-100 truncate mt-0.5">
            {hospitalName}
          </p>
        </div>
        <span className="shrink-0 whitespace-nowrap rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] font-bold text-emerald-300">
          Active: {activeRadiusKm} km
        </span>
      </div>

      <div className="flex justify-center">
        <svg
          viewBox={`0 0 ${size} ${size}`}
          className="w-full max-w-[310px] select-none"
          role="img"
          aria-label={`Progressive radius radar centered on ${hospitalName} with active search radius ${activeRadiusKm} km`}
        >
          <defs>
            <radialGradient id="radarGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#6366f1" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#0b1120" stopOpacity="0" />
            </radialGradient>
          </defs>

          <circle cx={cx} cy={cy} r={maxPxRadius} fill="url(#radarGlow)" />

          {displayRings.map((km) => {
            const r = (km / maxViewKm) * maxPxRadius;
            const isActive = Math.abs(km - activeRadiusKm) < 0.6;
            const isCovered = km <= activeRadiusKm;
            return (
              <g key={km}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="none"
                  stroke={isActive ? "#818cf8" : isCovered ? "#38bdf8" : "#1e293b"}
                  strokeWidth={isActive ? 2.2 : 1}
                  strokeDasharray={isActive ? "none" : "4 4"}
                  opacity={isActive ? 0.95 : 0.7}
                />
                <text
                  x={cx + 4}
                  y={cy - r + 10}
                  fill={isActive ? "#a5b4fc" : "#94a3b8"}
                  fontSize="9"
                  fontWeight="600"
                >
                  {km}km
                </text>
              </g>
            );
          })}

          <line
            x1={cx - maxPxRadius}
            y1={cy}
            x2={cx + maxPxRadius}
            y2={cy}
            stroke="#1e293b"
            strokeWidth="1"
          />
          <line
            x1={cx}
            y1={cy - maxPxRadius}
            x2={cx}
            y2={cy + maxPxRadius}
            stroke="#1e293b"
            strokeWidth="1"
          />

          {donors.map((d) => {
            if (d.latitude === null || d.longitude === null) return null;
            const pt = projectPoint(d.latitude, d.longitude);
            const committed =
              d.status === "ACCEPTED" ||
              d.status === "PREPARING" ||
              d.status === "TRAVELLING" ||
              d.status === "ARRIVED";
            const notified = d.status === "NOTIFIED";
            const fill = committed
              ? "#10b981"
              : notified
                ? "#f59e0b"
                : d.isAvailable
                  ? "#38bdf8"
                  : "#64748b";
            return (
              <g key={d.id}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={committed || notified ? 5.5 : 4}
                  fill={fill}
                  stroke="#020617"
                  strokeWidth="1.5"
                />
                <title>
                  {`${formatBloodGroup(d.bloodGroup as BloodGroupCode)} • ${d.area || "Donor"} ${d.status ? `(${d.status})` : ""}`}
                </title>
              </g>
            );
          })}

          <circle cx={cx} cy={cy} r={7} fill="#6366f1" stroke="#fff" strokeWidth="2" />
          <text x={cx} y={cy + 3} textAnchor="middle" fill="#fff" fontSize="9" fontWeight="bold">
            H
          </text>
        </svg>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-[11px] font-mono text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-indigo-500 ring-1 ring-white" /> Hospital
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Committed
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Notified
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-sky-400" /> Available
        </span>
      </div>
    </div>
  );
}
