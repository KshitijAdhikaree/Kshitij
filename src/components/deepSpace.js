import * as T from "three";
import { catalog, horizon, LY } from "./universeCatalog";
import { orbit } from "./orbits";

// Store destination-relative offsets separately from large intergalactic positions.
export function coordinate(name, time, origin, out) {
  const item = catalog[name];
  if (item.center) return out.fromArray(item.center).sub(origin);
  if (name === "Sun") return out.copy(origin).negate();
  const parent = item.parent || "Sun";
  coordinate(parent, time, origin, out);
  const [x, , z] = orbit(name, time);
  out.x += x;
  out.z += z;
  return out;
}
export function sector(name) {
  const item = catalog[name];
  return item.center || (item.parent ? sector(item.parent) : [0, 0, 0]);
}
export function planTransit(length, mode, speed) {
  if (length < 500 || (length < 300000 && (!mode || mode === "Auto"))) return null;
  const drive =
    !mode || mode === "Auto"
      ? length > 1e6 * LY
        ? "Jump"
        : length > 100 * LY
          ? "Warp"
          : "Hyperdrive"
      : mode;
  const seconds = { Jump: 3.5, Warp: 6, Hyperdrive: 9 }[drive];
  return {
    drive,
    duration: (seconds + Math.max(0, Math.log10(length / LY)) * 0.32) / speed,
    elapsed: 0,
    length,
  };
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
  const { type, color, name } = catalog[group.name];
  if (type === "Black hole") {
    group.add(singularity(light));
    return;
  }
  if (["Moon", "Dwarf planet", "Comet", "Exoplanet", "Asteroid"].includes(type)) {
    const geometry = new T.IcosahedronGeometry(1, 22);
    const p = geometry.attributes.position;
    const rocky = ["Comet", "Asteroid"].includes(type) || ["Phobos", "Deimos"].includes(name);
    const colors = [];
    for (let j = 0; j < p.count; j++) {
      const v = new T.Vector3().fromBufferAttribute(p, j);
      const wave = (n) => Math.sin(n * v.x + 2 * Math.cos(v.y * n)) * Math.cos(v.z * n + v.y);
      const h = wave(4) * 0.4 + wave(13) * 0.26 + wave(37) * 0.19 + wave(74) * 0.15;
      const c = new T.Color(color).multiplyScalar(0.72 + h * 0.62);
      if (type === "Exoplanet" && h < -0.12) c.set("#173554");
      colors.push(c.r, c.g, c.b);
      v.multiplyScalar(1 + h * (rocky ? 0.22 : 0.015));
      p.setXYZ(j, v.x, v.y, v.z);
    }
    geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const model = new T.Mesh(
      geometry,
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 }),
    );
    if (rocky || name === "Haumea") model.scale.set(1, 0.67, 0.83);
    group.add(model);
    if (type === "Comet")
      for (let j = 0; j < 32; j++) {
        const puff = glow(group, light, 0x84d9ff, 2 + j * 0.14);
        puff.position.z = j * 0.45;
        puff.material.opacity = 0.2 / (1 + j * 0.15);
      }
    return;
  }
  const star = type === "Star" || type === "Pulsar";
  if (star) {
    group.add(new T.Mesh(new T.SphereGeometry(1, 48, 36), new T.MeshBasicMaterial({ color })));
    glow(group, light, color, 5);
    if (type === "Pulsar")
      for (const side of [-1, 1]) {
        const jet = new T.Mesh(
          new T.ConeGeometry(0.45, 6, 20),
          new T.MeshBasicMaterial({
            transparent: true,
            opacity: 0.45,
            color,
            blending: T.AdditiveBlending,
          }),
        );
        jet.rotation.z = side > 0 ? Math.PI : 0;
        jet.position.y = side * 3;
        group.add(jet);
      }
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
        size: type === "Region" ? 0.018 : 0.009,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    ),
  );
  if (spiral) glow(group, light, 0xffdab7, 0.7);
  group.rotation.x = 0.65;
}
