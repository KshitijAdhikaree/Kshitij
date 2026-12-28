// Run with node scripts/body-surfaces.mjs [profile ...]. Illustrative, not surveyed terrain.
import sharp from "sharp";
import { ImprovedNoise } from "three/examples/jsm/math/ImprovedNoise.js";
import { MathUtils } from "three";
const { clamp, smoothstep } = MathUtils;
const noise = new ImprovedNoise();
const width = 1536,
  height = width / 2;
// Low and high albedo colors, impact count, crater depth.
const profiles = {
  deimos: ["514842", "b5a99b", 950, 0.06],
  phobos: ["393437", "ad9883", 1900, 0.14],
  io: ["ad4c19", "fff2ad", 520, 0],
  europa: ["a88e77", "f7f2dc", 36, 0.045],
  ganymede: ["453e38", "d1c7b8", 3600, 0.07],
  callisto: ["231f1d", "938779", 9700, 0.085],
  titan: ["ac6326", "ffce76", 0, 0],
  enceladus: ["abc3ce", "ffffff", 730, 0.06],
  titania: ["554e4d", "cec3b6", 4400, 0.085],
  triton: ["827172", "f4dace", 340, 0.05],
  charon: ["575252", "d6cfbf", 3300, 0.08],
  pluto: ["642f20", "f0d8b7", 1650, 0.052],
  ceres: ["333539", "a6a39f", 7200, 0.13],
  eris: ["bdb9b5", "fffaf2", 650, 0.035],
  makemake: ["743527", "edbf99", 1250, 0.052],
  haumea: ["999ba0", "f8f7f1", 1000, 0.046],
  vesta: ["343133", "bfb4a5", 5700, 0.14],
  halley: ["211e1e", "706863", 840, 0.12],
  "67p": ["272526", "90867b", 1250, 0.14],
  "proxima-b": ["372d28", "c19a78", 600, 0.045],
  "trappist-b": ["251e1c", "b08062", 2100, 0.068],
  "trappist-c": ["3c3028", "c6ae93", 2550, 0.065],
  "trappist-d": ["6b3d2d", "e4bb85", 650, 0.042],
  "trappist-e": ["263e48", "bda57b", 80, 0.026],
  "trappist-f": ["384759", "e3e6dc", 310, 0.033],
  "trappist-g": ["7a7877", "f0f0e9", 920, 0.046],
  "trappist-h": ["8a8792", "e8eff7", 1650, 0.054],
  "red-dwarf": ["7b2615", "ffcca1", 0, 0],
  "solar-star": ["b76526", "fff4d7", 0, 0],
  "blue-star": ["87aeed", "f7fcff", 0, 0],
  "red-giant": ["9d280c", "ffdc89", 0, 0],
};
for (const [name, [low, high, count, relief]] of Object.entries(profiles)) {
  if (process.argv.length > 2 && !process.argv.slice(2).includes(name)) continue;
  let seed = [...name].reduce((s, c) => 31 * s + c.charCodeAt(0), 0) >>> 0;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const offset = random() * 200;
  const rgb = Buffer.alloc(width * height * 3),
    terrain = new Float32Array(width * height);
  const dark = Buffer.from(low, "hex"),
    light = Buffer.from(high, "hex");
  const ice = name === "europa" || name === "enceladus";
  const exoplanet = name.startsWith("trappist-") || name === "proxima-b";
  const stellar = !relief && !count && name !== "titan";
  const weathering =
    {
      pluto: 0.22,
      ceres: 0.42,
      eris: 0.15,
      makemake: 0.25,
      haumea: 0.18,
      vesta: 0.35,
      halley: 0.2,
      "67p": 0.16,
    }[name] ?? (exoplanet ? 0.23 : 1);
  // Sample in 3D so the two edges of the texture match.
  for (let i = 0; i < terrain.length; i++) {
    const theta = (Math.PI * (Math.floor(i / width) + 0.5)) / height;
    const phi = (2 * Math.PI * ((i % width) + 0.5)) / width;
    const x = Math.cos(phi) * Math.sin(theta),
      y = Math.cos(theta),
      z = Math.sin(phi) * Math.sin(theta);
    const sample = (f) => noise.noise(x * f + offset, y * f, z * f);
    const broad = sample(2.6) + 0.5 * sample(6);
    const mid = sample(14) + 0.65 * sample(29) + 0.4 * sample(61);
    const fine = sample(122) + sample(236) + random() - 0.5;
    let tone = 0.52 + broad * 0.38 + mid * 0.21 + fine * 0.078;
    terrain[i] = mid * 0.27 + fine * 0.065;
    if (stellar) {
      // A broken network of bright convection cells separated by dark lanes.
      const giant = name === "red-giant";
      const cells = Math.abs(sample(giant ? 8 : 88) + 0.22 * fine);
      const lane = Math.exp(-cells * 14);
      const spot = smoothstep(sample(5) + mid * 0.26 + 0.045 * fine, 0.48, 0.67);
      tone = 0.79 + broad * (giant ? 0.62 : 0.15) + mid * 0.19 + fine * 0.16 - lane * 0.31;
      tone -= spot * (name === "red-dwarf" ? 0.92 : 0.48);
      if (name === "blue-star") tone = 0.6 + tone * 0.45;
    }
    if (exoplanet) {
      const h = broad + 0.43 * mid + 0.11 * fine;
      const polar = Math.abs(y) + h * 0.15;
      const glacier = ["trappist-f", "trappist-g", "trappist-h"].includes(name);
      const temperate = name === "trappist-e" || name === "proxima-b";
      tone = 0.49 + h * 0.53;
      terrain[i] += 0.56 * sample(52) + 0.16 * fine;
      if (glacier) {
        const cracks = Math.exp(-48 * Math.abs(sample(6) + mid * 0.15));
        tone += 0.18 + 0.23 * polar - cracks * 0.58;
        terrain[i] -= cracks * 0.97;
      } else if (temperate) {
        const land = smoothstep(h, -0.14, -0.07);
        tone *= land;
        terrain[i] *= land;
      } else {
        const ridges = Math.abs(sample(15) + mid * 0.25);
        tone += ridges * 0.31 - 0.13;
        terrain[i] += ridges * 0.95;
      }
      const frost = temperate ? smoothstep(polar, 0.78, 0.94) : 0;
      const clouds =
        temperate || name === "trappist-f"
          ? smoothstep(
              noise.noise(x * 6 + mid, y * 21 + broad * 4, z * 6 + offset) +
                fine * 0.13 +
                broad * 0.29,
              0.18,
              0.66,
            )
          : 0;
      const cover = Math.max(frost, clouds * 0.89);
      for (let k = 0; k < 3; k++) {
        const c = dark[k] + (light[k] - dark[k]) * clamp(tone, 0, 1);
        rgb[i * 3 + k] = c + (241 - c) * cover;
      }
      terrain[i] *= 1 - cover;
      continue;
    }
    if (ice || name === "ganymede") {
      const fracture = Math.exp(-75 * Math.abs(sample(4) + 0.07 * mid));
      tone += (ice ? 0.21 : 0) - fracture * 0.62;
      terrain[i] -= fracture * 0.65;
    }
    if (name === "titan") tone = 0.66 + 0.19 * y + 0.09 * broad + 0.028 * Math.sin(y * 28);
    if (name === "triton") tone += 0.35 * smoothstep(-y + mid * 0.12, 0.1, 0.45);
    if (name === "callisto") tone *= 0.68;
    const cap = name === "charon" ? smoothstep(y + 0.09 * mid, 0.68, 0.97) : 0;
    if (name === "vesta") {
      const belts = Math.sin(104 * (y + 0.12 * x + 0.009 * mid));
      const groove = smoothstep(belts, 0.52, 1) * Math.exp(-22 * y * y);
      terrain[i] -= groove * 0.9;
      tone -= groove * 0.17;
    }
    if (name === "67p" || name === "halley") {
      const ledge = Math.sin(45 * (y + 0.2 * broad + mid * 0.04));
      terrain[i] += 0.45 * ledge + 0.95 * mid + 0.17 * fine;
      tone += 0.1 * ledge + 0.13 * mid;
    }
    if (name === "pluto") {
      tone += 0.24 * y - 0.39 * Math.exp(-16 * (y + 0.12 + 0.15 * broad) ** 2);
      tone += 0.19 * sample(42) + 0.1 * sample(88);
      const frost = smoothstep(y + 0.33 * broad + 0.18 * mid + 0.07 * fine, 0.35, 0.58);
      tone += 0.27 * frost;
      terrain[i] += 0.6 * sample(47) + 0.17 * fine;
    }
    if (name === "makemake") tone += 0.24 * y ** 4 + 0.12 * sample(8);
    for (let k = 0; k < 3; k++) {
      const c = dark[k] + (light[k] - dark[k]) * clamp(tone, 0, 1);
      rgb[3 * i + k] = c * (1 - cap * [0.27, 0.52, 0.59][k]);
    }
  }
  // Distribute bowls and ejecta over equal areas, compensating for latitude.
  for (let n = 0; n < count; n++) {
    const cx = random() * width,
      cy = (Math.acos(2 * random() - 1) * height) / Math.PI;
    const stretch = Math.sin((cy * Math.PI) / height);
    const r = Math.min(46, 1.1 / random() ** 0.68);
    if (cy < 2 * r || cy + 2 * r >= height) continue;
    const depth = r * relief * (0.5 + random());
    for (let v = Math.ceil(cy - 2 * r); v < cy + 2 * r; v++) {
      for (let u = Math.ceil(cx - (2 * r) / stretch); u < cx + (2 * r) / stretch; u++) {
        const d = Math.hypot((u - cx) * stretch, v - cy) / r;
        if (d >= 2) continue;
        const i = v * width + ((u + width) % width);
        const bowl = Math.max(0, 1 - d * d),
          rim = Math.exp(-25 * (d - 1) ** 2);
        terrain[i] += depth * (0.32 * rim - bowl);
        const albedo =
          (name === "callisto" ? 105 : 32) * (rim + 0.48 * (1 - smoothstep(d, 0.9, 2))) - 36 * bowl;
        for (let j = i * 3; j < i * 3 + 3; j++) {
          rgb[j] =
            name === "io"
              ? rgb[j] * smoothstep(d, 0.3, 1.2)
              : clamp(rgb[j] + weathering * albedo, 0, 255);
        }
      }
    }
  }
  // Blend ice over the cratered substrate and deposit bright salts inside
  // an impact basin. The gallery looks toward the negative Z hemisphere.
  if (["pluto", "ceres", "haumea"].includes(name)) {
    for (let i = 0; i < terrain.length; i++) {
      const lat = Math.PI * (0.5 - (Math.floor(i / width) + 0.5) / height);
      const lon = 2 * Math.PI * (((i % width) + 0.5) / width - 0.75);
      if (Math.abs(lon) > 1.5 || Math.abs(lat) > 1.3) continue;
      const sample = (f) => noise.noise(lon * f, lat * f, offset);
      const rough = sample(9) + 0.52 * sample(24) + 0.31 * sample(73);
      let mask, color;
      if (name === "pluto") {
        const y = lat + 0.08 + 0.07 * rough;
        const x = lon + 0.14 + 0.05 * rough;
        const west = Math.hypot((x + 0.17 + y * 0.31) / 0.29, y / 0.49);
        const east = Math.hypot((x - 0.18 - y * 0.64) / 0.34, (y - 0.02) / 0.38);
        mask = 1 - smoothstep(Math.min(west, east), 0.81, 1.12);
        const shade = rough * 13 + (west > 1 ? 24 * sample(53) - 17 : 4 * sample(84));
        color = [245 + shade, 230 + shade, 207 + shade];
        terrain[i] *= 1 - 0.88 * mask;
      } else if (name === "ceres") {
        const d = Math.hypot(lon - 0.18, lat - 0.34);
        terrain[i] +=
          1.4 * Math.exp(-(((d - 0.1) / 0.014) ** 2)) - 2 * Math.max(0, 1 - (d / 0.1) ** 2);
        const spots = Math.min(d, Math.hypot(lon - 0.13, lat - 0.33) * 1.7);
        mask = 1 - smoothstep(spots + rough * 0.014, 0.006, 0.031);
        color = [245, 246, 248];
      } else {
        mask = 1 - smoothstep(Math.hypot(lon - 0.49, lat + 0.12) + rough * 0.13, 0.06, 0.39);
        color = [152, 116, 99];
      }
      for (let k = 0; k < 3; k++) {
        const j = 3 * i + k;
        rgb[j] = clamp(rgb[j] * (1 - mask) + color[k] * mask, 0, 255);
      }
    }
  }
  const write = (suffix) =>
    sharp(rgb, { raw: { width, height, channels: 3 } })
      .webp({ quality: 90 })
      .toFile("public/planets/" + name + suffix + ".webp");
  await write("");
  if (!relief) continue;
  // Tangent-space normals give small craters changing shadows under sunlight.
  for (let i = 0; i < terrain.length; i++) {
    const col = i % width;
    const dx =
      (terrain[col ? i - 1 : i + width - 1] - terrain[col === width - 1 ? i - width + 1 : i + 1]) *
      0.8;
    const dy = ((terrain[i + width] ?? 0) - (terrain[i - width] ?? 0)) * 0.8;
    const scale = 127 / Math.hypot(dx, dy, 1);
    rgb[i * 3] = 128 + dx * scale;
    rgb[i * 3 + 1] = 128 + dy * scale;
    rgb[i * 3 + 2] = 128 + scale;
  }
  await write("-normal");
}
