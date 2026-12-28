// Radius, semimajor axis, fallback phase, period in minutes, spin, axial tilt.
import { kmPerUnit, entries, catalog, AU } from "./universeCatalog";
import { elements, planetPosition } from "./planetOrbits";
export { kmPerUnit };
const period = (days) => (days * 86400) / 60;
function planet(name, size, spin, tilt) {
  const [base, rate] = elements[name];
  return [size, base[0] * AU, 0, period((36525 * 360) / rate[3]), spin, tilt];
}
export const systems = {
  // Keep the outer ring (2.29 radii) inside Enceladus's orbit.
  Saturn: planet("Saturn", 4.4, 36, 26.7),
  Jupiter: planet("Jupiter", 7, 33, 3.1),
  Mars: planet("Mars", 2.5, 55, 25.2),
  "The Moon": [1, 384400 / kmPerUnit, 1.4, period(27.32), period(27.32), 6.7],
  "Gaia BH1": [5, 0, 0, 0, 0, 0],
  Mercury: planet("Mercury", 1.6, 115, 0.03),
  Venus: planet("Venus", 3, 158, 177.4),
  Earth: planet("Earth", 3.2, 53, 23.44),
  Uranus: planet("Uranus", 4.5, 45, 97.8),
  Neptune: planet("Neptune", 4.4, 43, 28.3),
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
// Explorer enlarges bodies but keeps real orbital distances. Use physical
// radii for both members of an overlapping pair, regardless of flight target.
const closePairs = entries.filter(
  ({ name, type, parent }) =>
    type === "Moon" && systems[name][1] <= systems[parent][0] + systems[name][0],
);
for (const { name, parent, radius } of closePairs) {
  systems[name][0] = radius / kmPerUnit;
  systems[parent][0] = catalog[parent].radius / kmPerUnit;
}

export function orbit(name, time) {
  if (elements[name]) return planetPosition(name, time);
  const [, radius, phase, period] = systems[name];
  const a = phase + (period ? ((name === "Triton" ? -time : time) * 2 * Math.PI) / period : 0);
  return [radius * Math.sin(a), 0, radius * Math.cos(a)];
}
