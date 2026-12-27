// Radius, orbit radius, starting angle, orbit seconds, spin seconds, axial tilt.
// Mean orbital distances in millions of km, from NASA's Planetary Fact Sheet.
import { kmPerUnit, entries } from "./universeCatalog";
export { kmPerUnit };
const radius = (millionKm) => (millionKm * 1e6) / kmPerUnit;
const period = (days) => (days * 86400) / 60;
export const systems = {
  Saturn: [6, radius(1432), -2.15, period(10759), 36, 26.7],
  Jupiter: [7, radius(778.5), 0.78, period(4333), 33, 3.1],
  Mars: [2.5, radius(228), -2.4, period(687), 55, 25.2],
  "The Moon": [1, radius(0.3844), 1.4, period(27.32), period(27.32), 6.7],
  "Gaia BH1": [5, 0, 0, 0, 0, 0],
  Mercury: [1.6, radius(57.9), -0.8, period(88), 115, 0.03],
  Venus: [3, radius(108.2), 2, period(224.7), 158, 177.4],
  Earth: [3.2, radius(149.6), -0.15, period(365.26), 53, 23.44],
  Uranus: [4.5, radius(2867), -2.5, period(30689), 45, 97.8],
  Neptune: [4.4, radius(4515), 2.4, period(60190), 43, 28.3],
  Sun: [35, 0, 0, 0, 98, 7.25],
};
for (const [i, item] of entries.entries()) {
  if (systems[item.name]) continue;
  const radius = item.center
    ? item.type === "Star"
      ? 10
      : item.type === "Black hole"
        ? 6
        : 14
    : item.type === "Region"
      ? 8
      : 1.15;
  systems[item.name] = [
    radius,
    (item.km || 0) / kmPerUnit,
    i * 2.4,
    item.days ? period(item.days) : 0,
    90,
    0,
  ];
}
export function orbit(name, time) {
  const [, radius, phase, period] = systems[name];
  const a = phase + (period ? ((name === "Triton" ? -time : time) * 2 * Math.PI) / period : 0);
  return [radius * Math.sin(a), 0, radius * Math.cos(a)];
}
