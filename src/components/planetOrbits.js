import { AU } from "./universeCatalog";

// NASA/JPL, Approximate Positions of the Planets, Table 1 (1800–2050).
// https://ssd.jpl.nasa.gov/planets/approx_pos.html
// [a (AU), e, inclination, mean longitude, longitude of perihelion, node]
// Angles in degrees, second row is change per Julian century. Earth uses EMB.
export const elements = {
  Mercury: [
    [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593],
    [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
  ],
  Venus: [
    [0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255],
    [0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418],
  ],
  Earth: [
    [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0.0],
    [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0.0],
  ],
  Mars: [
    [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891],
    [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  ],
  Jupiter: [
    [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909],
    [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  ],
  Saturn: [
    [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448],
    [-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
  ],
  Uranus: [
    [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503],
    [-0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589],
  ],
  Neptune: [
    [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574],
    [0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664],
  ],
};
export const epoch = Date.UTC(2000, 0, 1, 12);
export const minutesSinceJ2000 = (ms = Date.now()) => (ms - epoch) / 60000;
const radians = Math.PI / 180;
const century = 36525 * 1440;

// Convert a point in the orbital plane into scene axes (ecliptic Y, Z, X).
function ellipse(name, minutes) {
  const [base, rate] = elements[name];
  const t = minutes / century;
  const [a, e, inc, longitude, peri, node] = base.map((v, i) => v + rate[i] * t);
  const omega = (peri - node) * radians;
  const c = Math.cos(omega),
    s = Math.sin(omega);
  const C = Math.cos(node * radians),
    S = Math.sin(node * radians);
  const ci = Math.cos(inc * radians),
    si = Math.sin(inc * radians);
  const major = a * AU,
    minor = major * Math.sqrt(1 - e * e);
  return {
    e,
    mean: ((longitude - peri) % 360) * radians,
    point(E) {
      const x = major * (Math.cos(E) - e),
        y = minor * Math.sin(E);
      const u = c * x - s * y,
        v = s * x + c * y;
      return [S * u + C * ci * v, si * v, C * u - S * ci * v];
    },
  };
}

export function planetPosition(name, minutes) {
  const { mean, e, point } = ellipse(name, minutes);
  let E = mean;
  for (let i = 0; i < 8; i++) {
    const step = (E - e * Math.sin(E) - mean) / (1 - e * Math.cos(E));
    E -= step;
    if (Math.abs(step) < 1e-12) break;
  }
  return point(E);
}

// The shape changes slowly. Share samples for each simulated day across views.
const curves = new Map();
export function planetPath(name, minutes = 0, count = 256) {
  const day = Math.floor(minutes / 1440);
  const key = name + ":" + count;
  const cached = curves.get(key);
  if (cached?.day === day) return cached.points;
  const { point } = ellipse(name, (day + 0.5) * 1440);
  const points = Array.from({ length: count }, (_, i) => point((2 * Math.PI * i) / count));
  curves.set(key, { day, points });
  return points;
}
