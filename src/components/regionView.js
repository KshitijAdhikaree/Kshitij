import * as T from "three";
import { AU } from "./universeCatalog";
import { population, randomSequence, regions } from "./solarRegions";

function particles(name, preview) {
  const { outer, tint } = regions[name];
  const positions = [],
    colors = [];
  const base = new T.Color(tint);
  for (const [x, y, z, brightness] of population(name)) {
    positions.push(x / outer, y / outer, z / outer);
    const intensity = 0.15 + 0.85 * brightness;
    colors.push(base.r * intensity, base.g * intensity, base.b * intensity);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  return new T.Points(
    geometry,
    new T.PointsMaterial({
      vertexColors: true,
      size: preview ? 1.35 : 1.2,
      sizeAttenuation: false,
      transparent: true,
      opacity: preview ? 0.68 : 0.4,
      depthWrite: false,
    }),
  );
}

export function regionPreview(name) {
  const group = new T.Group();
  group.add(particles(name, true));
  return group;
}

// Compress distant points about the observer to keep them inside the far
// plane. The apparent direction and the observer's heliocentric offset agree.
export function regionSky(scene) {
  const layers = Object.entries(regions).map(([name, profile]) => {
    const points = particles(name, false);
    const factor = Math.min(1, 180000 / (profile.outer * AU));
    points.scale.setScalar(profile.outer * AU * factor);
    scene.add(points);
    return { points, factor, ...profile };
  });
  const offset = new T.Vector3();
  return (position, sun) => {
    offset.subVectors(sun, position);
    const distance = offset.length() / AU;
    for (const { points, inner, outer, factor } of layers) {
      points.visible = distance > inner * 0.8 && distance < outer * 1.2;
      if (!points.visible) continue;
      points.position.copy(position).addScaledVector(offset, factor);
      points.material.opacity =
        0.54 *
        T.MathUtils.smoothstep(distance, inner * 0.8, inner) *
        (1 - T.MathUtils.smoothstep(distance, outer, outer * 1.2));
    }
  };
}

// An enlarged local sample around the travel waypoint. A few nearby bodies
// provide parallax; most objects remain small and widely separated.
export function regionField(name) {
  const rocky = name === "Asteroid belt";
  const cloud = name === "Oort Cloud";
  const random = randomSequence(regions[name].seed + 1);
  const geometry = new T.IcosahedronGeometry(1, 3);
  const positions = geometry.attributes.position;
  const v = new T.Vector3();
  for (let i = 0; i < positions.count; i++) {
    v.fromBufferAttribute(positions, i);
    const { x, y, z } = v;
    v.multiplyScalar(
      1 + 0.14 * Math.sin(4 * x + y) * Math.cos(5 * z) + 0.05 * Math.sin(9 * y - 7 * z),
    );
    positions.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  const map = new T.TextureLoader().load(rocky ? "/planets/vesta.webp" : "/planets/charon.webp");
  map.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshStandardMaterial({ map, roughness: 0.97 });
  const rocks = new T.InstancedMesh(geometry, material, cloud ? 190 : 610);
  const transform = new T.Object3D();
  const color = new T.Color();
  for (let i = 0; i < rocks.count; i++) {
    const a = random() * Math.PI * 2;
    const y = cloud ? 2 * random() - 1 : (random() - random()) * (rocky ? 0.24 : 0.52);
    const plane = Math.sqrt(1 - y * y);
    const r = 0.45 + 36 * random() ** 1.45;
    transform.position.set(r * plane * Math.cos(a), r * y, r * plane * Math.sin(a));
    transform.rotation.set(a, 6 * random(), 6 * random());
    const size = (0.007 + random() ** 5 * 0.108) * Math.min(1, r * 0.55);
    transform.scale.set(size, size * (0.45 + random() * 0.5), size * (0.6 + random() * 0.4));
    transform.updateMatrix();
    rocks.setMatrixAt(i, transform.matrix);
    color.set(rocky ? 0xe6d1ba : !cloud && random() < 0.32 ? 0xd79971 : 0xc4defa);
    rocks.setColorAt(i, color.multiplyScalar(0.5 + random() * 0.8));
  }
  return rocks;
}
