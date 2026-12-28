import * as T from "three";
import { catalog, horizon, kmPerUnit, LY } from "./universeCatalog";
import { orbit } from "./orbits";
import { bodySurface, stellarSurface } from "./bodySurface";
import { regionField } from "./regionView";
import { pulsar } from "./pulsar";

// Store destination-relative offsets separately from large intergalactic positions.
export function coordinate(name, time, origin, out) {
  const item = catalog[name];
  if (item.center) return out.fromArray(item.center).sub(origin);
  if (name === "Sun") return out.copy(origin).negate();
  const parent = item.parent || "Sun";
  coordinate(parent, time, origin, out);
  const [x, y, z] = orbit(name, time);
  out.x += x;
  out.y += y;
  out.z += z;
  return out;
}
export function sector(name) {
  const item = catalog[name];
  return item.center || (item.parent ? sector(item.parent) : [0, 0, 0]);
}
// Preserve local steering inside 10 million km. Beyond that, add seconds
// per tenfold increase in distance to keep even cosmic journeys playable.
const driveRange = 10_000_000 / kmPerUnit;
const secondsPerDecade = { Hyperdrive: 2.2, Warp: 1.7, Jump: 1.3 };
export function planTransit(length, mode, speed) {
  if (length < driveRange) return null;
  let drive = mode;
  let seconds = 6;
  if (!mode || mode === "Auto") {
    // Each faster drive only changes the slope beyond its own threshold.
    // Carry forward the time already accrued in the nearer bands.
    let start = driveRange;
    for (const [name, end] of [
      ["Hyperdrive", 100 * LY],
      ["Warp", 1e6 * LY],
      ["Jump", Infinity],
    ]) {
      drive = name;
      seconds += secondsPerDecade[name] * Math.log10(Math.min(length, end) / start);
      if (length <= end) break;
      start = end;
    }
  } else {
    seconds += secondsPerDecade[drive] * Math.log10(length / driveRange);
  }
  return {
    drive,
    duration: seconds / speed,
    elapsed: 0,
    length,
  };
}
// Blend a smooth launch into a logarithmic approach. Reserve the last fifth
// for visible local travel, even when crossing billions of light-years.
export function transitFrame(leg, stop) {
  const t = Math.min(1, leg.elapsed / leg.duration);
  const u = T.MathUtils.clamp((t - 0.24) / 0.56, 0, 1);
  const decades = Math.max(0, Math.log(leg.length / (14 * stop)));
  const scale = (leg.length - stop) * Math.exp(-decades * u * u * (3 - 2 * u));
  const tail = (1 - t) ** 2 * (1 + 2 * t);
  const slope = 6 * t * (1 - t) + (tail * decades * 6 * u * (1 - u)) / 0.56;
  return { t, left: stop + scale * tail, speed: (scale * slope) / leg.duration };
}
export function constrain(origin, position) {
  if (origin.length() + position.length() < horizon) return;
  const radial = origin.clone().normalize();
  // Retain local precision at the boundary.
  if (Math.abs(origin.length() - horizon) < 10000) {
    const along = position.dot(radial);
    const excess = along + Math.max(0, position.lengthSq() - along * along) / (2 * horizon);
    if (excess > 0) position.addScaledVector(radial, -excess);
  } else if (radial.copy(origin).add(position).length() > horizon)
    position.copy(radial.setLength(horizon)).sub(origin);
}

// Only build detailed surfaces or particle fields when their sector is in view.
export function populate(group, light, glow, singularity) {
  const { type, color, name, surface } = catalog[group.name];
  if (type === "Region") {
    group.add(regionField(name));
    return;
  }
  if (type === "Black hole") {
    group.add(singularity(name));
    return;
  }
  if (["Moon", "Dwarf planet", "Comet", "Asteroid", "Exoplanet"].includes(type)) {
    group.add(bodySurface(name, surface));
    if (type === "Comet") {
      glow(group, light, 0xbfe6ef, 3.6).material.opacity = 0.14;
      for (let j = 1; j <= 24; j++) {
        const t = j / 24;
        const ion = glow(group, light, 0x87bfff, 0.7 + 1.15 * t);
        ion.position.z = 11 * t;
        ion.material.opacity = 0.095 * (1 - t) ** 2;
        const dust = glow(group, light, 0xf5d5a8, 1.65 + 3.5 * t);
        dust.position.set(2.3 * t * t, 0, 7 * t);
        dust.material.opacity = 0.065 * (1 - t) ** 2;
      }
    }
    return;
  }
  if (type === "Star") {
    group.add(stellarSurface(name, surface));
    glow(group, light, color, 5.6).material.opacity = 0.78;
    glow(group, light, color, 3.3).material.opacity = 0.96;
    return;
  }
  if (type === "Pulsar") {
    pulsar(group, light, glow);
    return;
  }
  const spiral = type === "Galaxy";
  const nebula = type === "Nebula";
  const points = [],
    colors = [];
  for (let i = 0; i < 3600; i++) {
    const r = Math.random() ** 0.8;
    const a = spiral ? (i % 3) * 2.094 + r * 6 + Math.random() * 0.65 : Math.random() * 6.28;
    const y = (Math.random() - 0.5) * (spiral ? 0.16 : 1.4);
    const v = new T.Vector3(r * Math.cos(a), y, r * Math.sin(a));
    if (type === "Illustration") v.y *= 0.25 + Math.cos(11 * v.x) * 0.2;
    points.push(...v.toArray());
    colors.push(...new T.Color(color).lerp(new T.Color(0xffffff), Math.random() * 0.9).toArray());
    if (i < 70 && (nebula || spiral || type === "Illustration")) {
      const particle = glow(group, light, i % 3 ? color : 0x807bff, nebula ? 0.85 : 0.42);
      particle.position.copy(v);
      particle.material.opacity = nebula ? 0.26 : 0.13;
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  group.add(
    new T.Points(
      geo,
      new T.PointsMaterial({
        vertexColors: true,
        size: 0.009,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    ),
  );
  if (spiral) glow(group, light, 0xffdab7, 0.7);
  group.rotation.x = 0.65;
}
