import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { exhaustMaterial } from "./exhaustMaterial";

// EMU-inspired life support assembly, in the centered flight model's coordinates.
// Batch the rigid parts by finish so each preview needs only a few draw calls.
export function lifeSupportPack(finishes) {
  const pack = new T.Group();
  pack.name = "Life support backpack";
  pack.position.set(0, 0.295, 0.19);
  const shell = new T.MeshStandardMaterial({ roughness: 0.83 });
  const trim = new T.MeshStandardMaterial();
  finishes.set(shell, "shell");
  finishes.set(trim, "trim");
  const fabric = new T.MeshStandardMaterial({ color: 0xe0e3df, roughness: 0.92 });
  const gasket = new T.MeshStandardMaterial({ color: 0x253041, roughness: 0.65 });
  const metal = new T.MeshStandardMaterial({ color: 0xb8c4ce, metalness: 0.52, roughness: 0.4 });
  const brass = new T.MeshStandardMaterial({ color: 0xd8a457, metalness: 0.52 });
  const batches = new Map();
  const jets = [];
  const spill = new T.PointLight(0x65ceff, 0, 0.82, 2);
  spill.position.set(0, -0.51, 0.35);
  pack.add(spill);
  function part(material, geo, x, y, z) {
    if (!batches.has(material)) batches.set(material, []);
    geo.translate(x, y, z);
    batches.get(material).push(geo.index ? geo.toNonIndexed() : geo);
  }
  function box(mat, x, y, z, w, h, d, r = 0.004) {
    part(mat, new RoundedBoxGeometry(w, h, d, 2, r), x, y, z);
  }
  function line(mat, points, radius) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    part(mat, new T.TubeGeometry(curve, 22, radius, 10), 0, 0, 0);
  }

  // Harness, insulated main enclosure and separated lower oxygen module.
  box(gasket, 0, 0, 0.027, 0.43, 0.76, 0.13, 0.045);
  box(metal, 0, 0, 0.087, 0.49, 0.767, 0.048, 0.018);
  box(shell, 0, 0.082, 0.182, 0.5, 0.62, 0.223, 0.044);
  box(gasket, 0, -0.23, 0.183, 0.456, 0.043, 0.196, 0.012);
  box(fabric, 0, -0.316, 0.178, 0.48, 0.16, 0.218, 0.032);
  box(fabric, 0, 0.101, 0.292, 0.405, 0.48, 0.034, 0.017);
  box(shell, 0, 0.101, 0.31, 0.367, 0.445, 0.018, 0.009);
  box(trim, 0, 0.239, 0.321, 0.363, 0.037, 0.006);
  box(gasket, 0, 0.144, 0.324, 0.236, 0.09, 0.012);
  for (let i = 0; i < 5; i++)
    box(metal, 0, 0.113 + i * 0.015, 0.333, 0.215, 0.006, 0.01);
  box(gasket, 0, -0.315, 0.288, 0.214, 0.069, 0.011);
  box(metal, 0, -0.315, 0.299, 0.17, 0.026, 0.02);
  for (const s of [-1, 1]) {
    // Cant both bells away from the boots. Their local +Z is the exhaust axis.
    const mount = new T.Group();
    mount.position.set(s * 0.219, -0.309, 0.25);
    mount.quaternion.setFromUnitVectors(
      new T.Vector3(0, 0, 1), new T.Vector3(s * 0.32, -1, 0.18).normalize(),
    );
    pack.add(mount);
    function collar(material, inlet, outlet, length, z) {
      const shape = new T.CylinderGeometry(outlet, inlet, length, 24);
      shape.rotateX(Math.PI / 2);
      const segment = new T.Mesh(shape, material);
      segment.position.z = z;
      mount.add(segment);
    }
    collar(metal, 0.068, 0.068, 0.093, 0.022);
    collar(gasket, 0.057, 0.04, 0.046, 0.09);
    collar(brass, 0.048, 0.048, 0.018, 0.113);
    collar(metal, 0.042, 0.079, 0.079, 0.159);
    collar(gasket, 0.068, 0.068, 0.005, 0.199);
    const jet = new T.Mesh(new T.BoxGeometry(1, 1, 1).translate(0, 0, 0.5), exhaustMaterial(s));
    jet.name = "Suit exhaust";
    jet.visible = false;
    jet.position.z = 0.202;
    mount.add(jet);
    jets.push(jet);
    // Side bottles, retaining bands, quick disconnects and return hoses.
    part(metal, new T.CapsuleGeometry(0.047, 0.325, 6, 16), s * 0.251, 0.032, 0.173);
    for (const y of [-0.085, 0.157])
      part(gasket, new T.CylinderGeometry(0.051, 0.051, 0.036, 16), s * 0.251, y, 0.173);
    for (const y of [-0.23, 0.29])
      box(metal, s * 0.208, y, 0.286, 0.033, 0.072, 0.03);
    part(brass, new T.CylinderGeometry(0.029, 0.029, 0.06, 12), s * 0.252, -0.19, 0.173);
    line(fabric, [
      [s * 0.252, -0.209, 0.173], [s * 0.275, -0.31, 0.134],
      [s * 0.284, -0.345, 0.016], [s * 0.238, -0.309, -0.099],
      [s * 0.193, -0.285, -0.131],
    ], 0.019);
    box(trim, s * 0.151, -0.315, 0.29, 0.032, 0.113, 0.008);
    box(fabric, s * 0.137, 0.376, 0.157, 0.058, 0.066, 0.14, 0.02);
  }
  // Recessed service panel and paired hose ports.
  box(metal, 0, -0.037, 0.321, 0.223, 0.093, 0.016);
  for (const x of [-0.066, 0.066]) {
    part(brass, new T.CylinderGeometry(0.029, 0.029, 0.021, 8).rotateX(Math.PI / 2), x, -0.037, 0.338);
    part(gasket, new T.CircleGeometry(0.018, 12), x, -0.037, 0.349);
  }
  for (const [material, geometries] of batches)
    pack.add(new T.Mesh(mergeGeometries(geometries), material));
  let power = 0;
  function fire(target, dt, time, reduced) {
    power += (target - power) * (1 - Math.exp(-dt * (target > power ? 16 : 22)));
    if (power < 0.01) power = 0;
    const pulse = reduced ? 1 : 1 + 0.035 * Math.sin(time * 37) + 0.021 * Math.sin(time * 53);
    spill.intensity = 0.075 * power * pulse;
    for (const jet of jets) {
      jet.visible = power > 0;
      if (!jet.visible) continue;
      const width = 0.48 + power * 0.09;
      jet.scale.set(width, width, (0.54 * power + 0.22 * power * power) * pulse);
      jet.material.uniforms.power.value = power * pulse;
      jet.material.uniforms.phase.value = reduced ? 0 : time;
    }
  }
  return { pack, fire };
}
