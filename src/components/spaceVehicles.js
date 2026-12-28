import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { batch, detailedHull, reflections } from "./vehicleHulls";
import { exhaustMaterial } from "./exhaustMaterial";

// Local forward is -Z, shared with the astronaut's flight heading.
export function buildVehicle(index) {
  const root = new T.Group();
  const envMap = reflections();
  const paint = (color, metalness = 0.35, roughness = 0.34) =>
    new T.MeshStandardMaterial({ color, metalness, roughness, envMap, envMapIntensity: 1.45 });
  const white = paint(0xc7ccd4, 0.17, 0.43),
    dark = paint(0x1c222a, 0.58, 0.44),
    alloy = paint(0x9aa8bb, 0.76, 0.32),
    red = new T.MeshPhysicalMaterial({
      color: 0xb50717,
      metalness: 0.45,
      roughness: 0.23,
      clearcoat: 1,
      clearcoatRoughness: 0.085,
      envMap,
      envMapIntensity: 1.6,
    }),
    glass = paint(0x19304c, 0.8, 0.11),
    orange = paint(0xc7581a, 0.36, 0.39);
  const lit = (color) => new T.MeshBasicMaterial({ color });
  const blue = lit(0x78edff),
    tail = lit(0xff202e);
  function part(geometry, material, x, y, z) {
    const m = new T.Mesh(geometry, material);
    m.position.set(x, y, z);
    root.add(m);
    return m;
  }
  function box(mat, x, y, z, w, h, d, r = 0.035) {
    return part(new RoundedBoxGeometry(w, h, d, 2, r), mat, x, y, z);
  }
  function tube(mat, x, y, z, front, rear, length) {
    const m = part(new T.CylinderGeometry(front, rear, length, 32), mat, x, y, z);
    m.rotation.x = -Math.PI / 2;
    return m;
  }
  const jets = [];
  const tint = [null, [0.1, 0.38, 1], [0.14, 0.58, 1], [1, 0.29, 0.045], [0.04, 0.86, 1]][index];
  const spill = new T.PointLight(new T.Color(...tint), 0, 1.8, 2);
  spill.position.set(0, -0.12, 1.78);
  root.add(spill);
  const throat = paint(0x151b24);
  throat.emissive.setRGB(...tint);
  function engine(x, y, z, r, plumeRadius = r) {
    tube(dark, x, y, z - r * 0.53, r * 0.87, r * 0.57, r * 0.78);
    tube(alloy, x, y, z, r * 0.49, r * 0.94, r * 1.42);
    for (const k of [-0.32, -0.12, 0.08]) {
      const radius = r * (0.76 + k * 0.32);
      tube(dark, x, y, z + r * k, radius, radius, r * 0.09);
    }
    tube(alloy, x, y, z + r * 0.7, r, r, r * 0.13);
    tube(dark, x, y, z + r * 0.77, r * 0.9, r * 0.9, r * 0.03);
    tube(throat, x, y, z + r * 0.79, r * 0.68, r * 0.68, r * 0.02);
    // A single wider exhaust volume for each tightly packed booster cluster.
    if (!plumeRadius) return;
    const jet = part(
      new T.BoxGeometry(1, 1, 1).translate(0, 0, 0.5),
      exhaustMaterial(Math.sign(x), tint),
      x,
      y,
      z + r * 0.805,
    );
    jet.name = "exhaust";
    jet.visible = false;
    jet.rotation.y = x * 0.06;
    jets.push({ jet, r: plumeRadius });
  }
  throat.emissiveIntensity = 0.08;
  detailedHull(index, {
    part,
    box,
    tube,
    paint,
    engine,
    white,
    alloy,
    glass,
    dark,
    red,
    blue,
    tail,
    orange,
  });
  batch(root, index === 1 ? [] : [white, dark, alloy]);
  let power = 0;
  root.userData.thrust = (target, dt, time, reduced, distance, scale = 1) => {
    power = T.MathUtils.damp(power, target, target > power ? 14 : 20, dt);
    if (power < 0.01) power = 0;
    const phase = reduced ? 0 : time;
    throat.emissiveIntensity = 0.08 + power;
    spill.distance = 1.8 * scale;
    spill.intensity = power * (index === 1 ? 0.14 : 0.5) * scale ** 2;
    for (const { jet, r } of jets) {
      jet.visible = power > 0;
      if (!jet.visible) continue;
      const pulse = reduced ? 1 : 1 + 0.045 * Math.sin(phase * 39 + jet.position.x * 7);
      const width = r * (6 + power);
      const length = (0.55 + r * 3.8) * power * pulse;
      // Keep the bright nozzle compact while the wake stretches behind it.
      const reach = Math.max(0.1, distance - 1.8);
      const trail = reduced ? 0 : 1.05 * Math.min(power, 1);
      const extent = Math.min(length + trail, reach);
      jet.scale.set(width, width, extent);
      jet.material.uniforms.stretch.value = Math.max(1, extent / length);
      jet.material.uniforms.phase.value = phase;
      jet.material.uniforms.power.value = power * pulse * 0.76;
    }
  };
  return root;
}
