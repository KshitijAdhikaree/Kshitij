// Illustrative populations in heliocentric AU. Draw the same sample in the
// atlas, gallery and sky so tilting or zooming never reshuffles the objects.
export const regions = {
  "Asteroid belt": { inner: 2.1, outer: 3.3, seed: 261, tint: "#dfb895", count: 3800 },
  "Kuiper belt": { inner: 30, outer: 50, seed: 441, tint: "#a5c9e9", count: 4600 },
  "Oort Cloud": { inner: 3000, outer: 100000, seed: 501, tint: "#bedafa", count: 5800 },
};

export function randomSequence(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const samples = new Map();
export function population(name) {
  if (samples.has(name)) return samples.get(name);
  const { inner, outer, seed, count } = regions[name];
  const random = randomSequence(seed);
  const points = [];
  while (points.length < count) {
    let r = inner + random() * (outer - inner);
    let vertical;
    if (name === "Oort Cloud") {
      // Uniform directions on the sphere, with more material toward the inside.
      vertical = 2 * random() - 1;
      r = inner + (outer - inner) * random() ** 1.35;
    } else {
      if (name === "Asteroid belt") {
        // Deplete the major Kirkwood resonances, allowing for eccentricity.
        if ([2.5, 2.82, 2.96, 3.28].some((gap) => Math.abs(r - gap) < 0.028) && random() < 0.88)
          continue;
        r += (random() - 0.5) * 0.045;
        vertical = (random() - random()) * 0.18;
      } else {
        // A thin classical belt and a broader population on inclined orbits.
        const cold = random() < 0.55;
        if (cold) r = 42 + random() * 5;
        vertical = (random() - random()) * (cold ? 0.08 : 0.52);
      }
    }
    const a = random() * Math.PI * 2;
    const planar = r * Math.sqrt(1 - vertical * vertical);
    points.push([planar * Math.cos(a), r * vertical, planar * Math.sin(a), random() ** 3]);
  }
  samples.set(name, points);
  return points;
}
