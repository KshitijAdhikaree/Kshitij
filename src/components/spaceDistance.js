export const AU_KM = 149_597_870.7;
export const LY_KM = 299_792.458 * 365.25 * 86400;

// Forecast the same acceleration and approach limits used in flight. Assume
// open space between departure and arrival, updating as the route changes.
export function estimateFlightSeconds(remaining, gap, speed, cruise, minimum, rate) {
  const step = 1 / 30;
  const blend = 1 - Math.exp(-7 * step);
  let seconds = 0;
  while (remaining > 0.01) {
    const limit = Math.min(cruise, Math.max(minimum, Math.min(gap, remaining) * rate));
    speed = Math.min(limit, speed + (limit - speed) * blend);
    const travel = speed * step;
    if (travel >= remaining) return seconds + remaining / speed;
    remaining -= travel;
    gap += travel;
    seconds += step;
    if (speed >= cruise * 0.999 && remaining > cruise / rate) {
      seconds += (remaining - cruise / rate) / cruise;
      remaining = cruise / rate;
    }
  }
  return seconds;
}

export function formatETA(seconds) {
  if (!Number.isFinite(seconds)) return "…";
  const total = Math.max(1, Math.ceil(seconds));
  if (total < 60) return total + "s";
  return Math.floor(total / 60) + "m " + String(total % 60).padStart(2, "0") + "s";
}

const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 5 });

export function formatKm(km) {
  return km == null ? "…" : whole.format(km) + " km";
}

export function formatDistance(km, unit = "Auto") {
  if (km == null || unit === "km" || (unit === "Auto" && km < AU_KM / 100)) return formatKm(km);
  if (unit === "AU" || (unit === "Auto" && km < LY_KM / 10))
    return compact.format(km / AU_KM) + " AU";
  if (unit === "Auto")
    for (const [factor, label] of [
      [1e9, "Gly"],
      [1e6, "Mly"],
      [1e3, "kly"],
    ])
      if (km >= LY_KM * factor) return compact.format(km / (LY_KM * factor)) + " " + label;
  return compact.format(km / LY_KM) + " ly";
}
