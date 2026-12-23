export const RADIUS_STAGES_KM = [2.5, 5, 10, 15, 20, 30] as const;

export function getRadiusForStage(stage: number): number {
  if (stage < 0) return RADIUS_STAGES_KM[0];
  if (stage >= RADIUS_STAGES_KM.length) return RADIUS_STAGES_KM[RADIUS_STAGES_KM.length - 1];
  return RADIUS_STAGES_KM[stage];
}

export function isFinalRadiusStage(stage: number): boolean {
  return stage >= RADIUS_STAGES_KM.length - 1;
}

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Great-circle Haversine distance in kilometers.
 */
export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

/**
 * Estimates road travel time in minutes using a road-tortuosity factor (1.32x)
 * and traffic-adjusted urban speed (base 34 km/h), plus 3-min hospital approach buffer.
 */
export function estimateTravelTimeMinutes(
  straightDistanceKm: number,
  trafficMultiplier: number = 1.2
): number {
  const roadDistanceKm = straightDistanceKm * 1.32;
  const effectiveSpeedKmh = Math.max(12, 34 / Math.max(0.8, trafficMultiplier));
  const driveMinutes = (roadDistanceKm / effectiveSpeedKmh) * 60;
  return Math.max(3, Math.round(driveMinutes + 3));
}

export function getTrafficConditionLabel(trafficMultiplier: number): string {
  if (trafficMultiplier <= 1.05) return "Clear Roads (1.0x)";
  if (trafficMultiplier <= 1.35) return "Moderate Urban Traffic";
  return "Heavy Peak Congestion";
}

export function buildNavigationUrl(
  originLat: number | null,
  originLon: number | null,
  destLat: number,
  destLon: number
): string {
  if (originLat !== null && originLon !== null) {
    return `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${originLat}%2C${originLon}%3B${destLat}%2C${destLon}`;
  }
  return `https://www.openstreetmap.org/?mlat=${destLat}&mlon=${destLon}#map=15/${destLat}/${destLon}`;
}
