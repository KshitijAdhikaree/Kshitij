import * as T from "three";
import { ImprovedNoise } from "three/examples/jsm/math/ImprovedNoise.js";

const textures = new T.TextureLoader();
const terrain = new ImprovedNoise();

function martianMoon(geometry, phobos) {
  const p = geometry.attributes.position;
  const v = new T.Vector3();
  const basin = new T.Vector3(-0.6, 0.2, 0.77).normalize();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const { x, y, z } = v;
    // Broad lobes shape the limb. Fine relief lives in the normal map.
    const noise = (f) => terrain.noise(x * f + (phobos ? 7 : 0), y * f, z * f);
    let radius = 1 + (phobos ? 0.16 : 0.11) * (noise(1.6) + 0.26 * noise(4));
    if (phobos) {
      const d = v.distanceTo(basin);
      radius -= 0.15 * (1 - T.MathUtils.smoothstep(d, 0, 0.42));
    }
    p.setXYZ(i, x * radius, y * radius, z * radius);
  }
}

function smallBody(geometry, name) {
  const p = geometry.attributes.position;
  const v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const { x, y, z } = v;
    const noise = (f) => terrain.noise(x * f + 14, y * f, z * f);
    const relief = noise(2) + 0.4 * noise(5) + 0.12 * noise(11);
    if (name === "Vesta") {
      // Rheasilvia's broad depression and central peak at the south pole.
      const d = Math.hypot(x - 0.13, z + 0.12);
      if (y < 0)
        v.y += 0.19 * (1 - T.MathUtils.smoothstep(d, 0, 0.84)) - 0.09 * Math.exp(-30 * d * d);
      v.multiplyScalar(1 + 0.058 * relief);
    } else if (name === "67P") {
      // Pinch one continuous surface between the larger body and raised head.
      const head = T.MathUtils.smoothstep(x, -0.12, 0.46);
      const neck = 1 - 0.56 * Math.exp(-16 * (x - 0.18) ** 2);
      const width = neck * (1 - 0.14 * head);
      v.set(x, y * width + 0.53 * head - 0.21, z * width + 0.12 * head);
      v.multiplyScalar(1 + 0.14 * relief);
    } else {
      v.y += 0.21 * Math.sin(3 * x);
      v.z *= 1 - 0.21 * x;
      v.multiplyScalar(1 + 0.17 * relief);
    }
    p.setXYZ(i, v.x, v.y, v.z);
  }
}

function smoothNormals(geometry) {
  const v = new T.Vector3();
  geometry.computeVertexNormals();
  // The UV seam and poles have duplicate vertices; share their normals.
  const normals = geometry.attributes.normal;
  const { widthSegments, heightSegments } = geometry.parameters;
  const stride = widthSegments + 1;
  for (let row = 0; row <= heightSegments; row++) {
    const first = row * stride;
    const step = row === 0 || row === heightSegments ? 1 : widthSegments;
    const sum = new T.Vector3();
    for (let i = first; i < first + stride; i += step) sum.add(v.fromBufferAttribute(normals, i));
    sum.normalize();
    for (let i = first; i < first + stride; i += step) normals.setXYZ(i, sum.x, sum.y, sum.z);
  }
}

const axes = {
  Phobos: [1, 0.69, 0.82],
  Deimos: [1, 0.73, 0.82],
  Ceres: [1, 0.93, 1],
  Haumea: [1, 0.51, 0.75],
  Vesta: [1, 0.78, 0.96],
  "67P": [1, 0.57, 0.61],
  "Halley’s Comet": [1, 0.5, 0.54],
};

export function bodySurface(name, surface) {
  const geometry = new T.SphereGeometry(1, 112, 72);
  const path =
    "/planets/" + (surface ?? (name === "Halley’s Comet" ? "halley" : name.toLowerCase()));
  const map = textures.load(path + ".webp");
  map.colorSpace = T.SRGBColorSpace;
  const normalMap = name === "Titan" || name === "Io" ? null : textures.load(path + "-normal.webp");
  const mesh = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({ map, normalMap, roughness: 0.98 }),
  );
  if (name === "Phobos" || name === "Deimos") {
    martianMoon(geometry, name === "Phobos");
    smoothNormals(geometry);
  } else if (["Vesta", "67P", "Halley’s Comet"].includes(name)) {
    smallBody(geometry, name);
    smoothNormals(geometry);
  }
  if (axes[name]) mesh.scale.fromArray(axes[name]);
  return mesh;
}

// A self-lit photosphere fades toward the limb in both chase and atlas views.
export function stellarMaterial(map) {
  const material = new T.MeshBasicMaterial({ map });
  material.onBeforeCompile = (shader) => {
    const varying = "varying float stellarFacing;\n";
    shader.vertexShader =
      varying +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `#include <project_vertex>
       vec3 eye = isOrthographic ? vec3(0., 0., 1.) : normalize(-mvPosition.xyz);
       stellarFacing = max(0., dot(normalize(normalMatrix * normal), eye));`,
      );
    shader.fragmentShader =
      varying +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
       diffuseColor.rgb *= mix(vec3(.48, .27, .18), vec3(1.32, 1.25, 1.2), stellarFacing);`,
      );
  };
  return material;
}

export function stellarSurface(name, surface) {
  const map = textures.load("/planets/" + surface + ".webp");
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = T.RepeatWrapping;
  map.offset.x =
    { "Barnard’s Star": 0.36, "TRAPPIST-1": 0.72, Sirius: 0.44, Polaris: 0.58 }[name] ?? 0;
  const star = new T.Mesh(new T.SphereGeometry(1, 96, 64), stellarMaterial(map));
  if (surface === "blue-star") star.material.color.setRGB(0.65, 0.77, 0.88);
  if (name === "Vega") star.scale.y = 0.84;
  return star;
}
