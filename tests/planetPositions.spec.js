const { test, expect } = require("@playwright/test");
const { AU } = require("../src/components/universeCatalog");
const { planetPosition, minutesSinceJ2000 } = require("../src/components/planetOrbits");

test("Explorer moons clear their parent, its rings and neighboring orbits", () => {
  const { entries } = require("../src/components/universeCatalog");
  const { systems } = require("../src/components/orbits");
  const moons = entries.filter((item) => item.type === "Moon");
  for (const { name, parent } of moons) {
    const [radius, distance] = systems[name];
    const outerEdge = systems[parent][0] * ({ Saturn: 2.29, Uranus: 1.65 }[parent] || 1);
    expect(distance - radius, name).toBeGreaterThan(outerEdge);
    for (const sibling of moons.filter((moon) => moon.parent === parent)) {
      const [otherRadius, otherDistance] = systems[sibling.name];
      if (otherDistance < distance)
        expect(distance - radius, name).toBeGreaterThan(otherDistance + otherRadius);
    }
  }
});

// Independent NASA/JPL Horizons DE441 heliocentric vectors, ecliptic J2000, AU.
// COMMAND 1–8, CENTER 500@10, TLIST 2461041.5, VEC_TABLE 1, OUT_UNITS AU-D.
const reference = {
  Mercury: [-0.215201304, -0.409207616, -0.01370327],
  Venus: [0.08887725, -0.72176238, -0.01504406],
  Earth: [-0.17426976, 0.96778567, -0.00005687],
  Mars: [0.34057968, -1.38700202, -0.03741723],
  Jupiter: [-1.69400303, 4.92888271, 0.01742624],
  Saturn: [9.50734337, 0.25773846, -0.38293553],
  Uranus: [9.88031798, 16.80001541, -0.0657198],
  Neptune: [29.87212004, 0.51893946, -0.69906718],
};
test("January 2026 planetary vectors agree with JPL Horizons", () => {
  const time = minutesSinceJ2000(Date.UTC(2026, 0, 1));
  for (const [name, vector] of Object.entries(reference)) {
    const [y, z, x] = planetPosition(name, time);
    const error =
      Math.hypot(...[x, y, z].map((v, i) => v / AU - vector[i])) / Math.hypot(...vector);
    expect(error, name).toBeLessThan(0.003);
  }
});
