import * as T from "three";

// Render the home link in its own viewport, independent of the flight camera.
export function orbitMark(link) {
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1.6, 1.6, 0.75, -0.75, 0.1, 10);
  camera.position.z = 4;
  const digits = new T.Group();
  scene.add(digits);
  const four = new T.Shape();
  four.moveTo(0.08, 0.49);
  for (const [x, y] of [
    [0.29, 0.49], [0.29, -0.1], [0.41, -0.1], [0.41, -0.27],
    [0.29, -0.27], [0.29, -0.49], [0.08, -0.49], [0.08, -0.27],
    [-0.39, -0.27], [-0.39, -0.1],
  ]) four.lineTo(x, y);
  four.closePath();
  const opening = new T.Path();
  opening.moveTo(0.08, 0.23);
  opening.lineTo(-0.18, -0.1);
  opening.lineTo(0.08, -0.1);
  opening.closePath();
  four.holes.push(opening);
  const zero = new T.Shape();
  zero.absellipse(0, 0, 0.392, 0.5, 0, Math.PI * 2);
  const hole = new T.Path();
  hole.absellipse(0, 0, 0.187, 0.32, 0, Math.PI * 2, true);
  zero.holes.push(hole);
  const faces = new T.MeshPhongMaterial({ color: 0xddeaff, specular: 0xffffff, shininess: 55 });
  const edges = new T.MeshPhongMaterial({ color: 0x54769f, specular: 0xabcfff });
  const bevel = { depth: 0.19, bevelThickness: 0.022, bevelSize: 0.016, bevelSegments: 3 };
  const fourGeo = new T.ExtrudeGeometry(four, bevel);
  const zeroGeo = new T.ExtrudeGeometry(zero, bevel);
  for (const x of [-0.98, 0, 0.98]) {
    const digit = new T.Mesh(x ? fourGeo : zeroGeo, [faces, edges]);
    digit.position.set(x, 0, -0.095);
    digits.add(digit);
  }
  const orbit = new T.Group();
  orbit.rotation.set(1.19, 0, 0.47, "ZXY");
  digits.add(orbit);
  const ring = new T.Mesh(new T.TorusGeometry(0.66, 0.019, 8, 80),
    new T.MeshBasicMaterial({ color: 0xffb382 }));
  const satellite = new T.Mesh(new T.SphereGeometry(0.061, 16, 12),
    new T.MeshBasicMaterial({ color: 0xffe1ac }));
  orbit.add(ring, satellite);
  const key = new T.DirectionalLight(0xfff6ec, 2.25);
  const rim = new T.DirectionalLight(0x89caff, 2);
  rim.position.set(-2, 1, -1);
  scene.add(key, rim, new T.HemisphereLight(0xffffff, 0x607cb2, 1.45));
  let rect, hover = 0;
  function resize() {
    rect = link.getBoundingClientRect();
  }
  function draw(renderer, time, dt, reduced, width, height) {
    if (renderer.getContext().isContextLost()) return;
    const active = link.matches(":hover, :focus-visible") ? 1 : 0;
    hover = reduced ? active : T.MathUtils.damp(hover, active, 8, dt);
    const tilt = reduced ? 0 : hover * 0.42;
    digits.rotation.set(0.17 + 0.055 * Math.sin(time), -0.24 + tilt + 0.09 * Math.sin(time * 0.72), 0);
    const a = time * 1.15 + tilt * 3 + 0.45;
    satellite.position.set(0.66 * Math.cos(a), 0.66 * Math.sin(a), 0);
    key.position.set(Math.sin(time * 1.2) * 3, 2, 4);
    faces.color.setHex(0xddeaff).lerp(ring.material.color, hover);
    renderer.autoClear = false;
    renderer.setViewport(rect.left, height - rect.bottom, rect.width, rect.height);
    renderer.clearDepth();
    renderer.render(scene, camera);
    renderer.setViewport(0, 0, width, height);
    renderer.autoClear = true;
    if (!link.dataset.rendered) link.dataset.rendered = "true";
  }
  function dispose() {
    delete link.dataset.rendered;
    for (const asset of [fourGeo, zeroGeo, faces, edges, ring.geometry, ring.material,
      satellite.geometry, satellite.material]) asset.dispose();
  }
  return { resize, draw, dispose };
}
