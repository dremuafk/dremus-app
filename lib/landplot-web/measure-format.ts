/** Turns stored meters and degrees into the units chosen in Settings. */

export type CoordinateFormat = "decimal" | "dms";

export function formatAngle(
  degrees: number,
  format: CoordinateFormat,
  latitude: boolean,
): string {
  if (!Number.isFinite(degrees)) return "—";
  if (format === "decimal") return degrees.toFixed(8);
  const negative = degrees < 0;
  const absolute = Math.abs(degrees);
  const whole = Math.floor(absolute);
  const minuteFloat = (absolute - whole) * 60;
  const minutes = Math.floor(minuteFloat);
  const seconds = (minuteFloat - minutes) * 60;
  const hemisphere = latitude ? (negative ? "S" : "N") : negative ? "W" : "E";
  const sec = seconds.toFixed(2).padStart(5, "0");
  return `${whole}° ${String(minutes).padStart(2, "0")}' ${sec}" ${hemisphere}`;
}

export function formatLengthUnit(
  meters: number,
  unit: "m" | "km" | "ft",
): string {
  if (!Number.isFinite(meters)) return "—";
  if (unit === "km") return `${(meters / 1000).toFixed(4)} km`;
  if (unit === "ft") return `${(meters / 0.3048).toFixed(2)} ft`;
  return `${meters.toFixed(2)} m`;
}
