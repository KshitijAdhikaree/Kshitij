import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// A cool horizon and narrow white strips give curved metal and glazing
// highlights that move with the viewpoint, even in interstellar darkness.
export function reflections() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const c = canvas.getContext("2d");
  const g = c.createLinearGradient(0, 0, 0, 256);
  for (const [y, color] of [
    [0, "#233251"],
    [0.26, "#7186ad"],
    [0.39, "#cbe8ff"],
    [0.41, "#07112a"],
    [0.6, "#070a10"],
    [0.69, "#586780"],
    [0.7, "#202c41"],
    [1, "#0b0d17"],
  ])
    g.addColorStop(y, color);
  c.fillStyle = g;
  c.fillRect(0, 0, 512, 256);
  c.fillStyle = "#fff9ec";
  for (const x of [27, 146, 280, 410]) {
    c.fillRect(x, 48, 39, 10);
    c.fillRect(x + 43, 48, 4, 10);
    c.fillRect(x + 6, 90, 4, 67);
  }
  const map = new T.CanvasTexture(canvas);
  map.mapping = T.EquirectangularReflectionMapping;
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

// Merge static hardware by finish so repeated fasteners and panels do not
// each cost a draw call. Keep the animated exhaust volumes separate.
function tileMap() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#626873";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 64; i++) {
    const x = (i % 8) * 64,
      y = Math.floor(i / 8) * 64;
    const v = 215 + ((i * 73) % 39);
    ctx.fillStyle = "rgb(" + v + "," + v + "," + Math.min(255, v + 2) + ")";
    ctx.fillRect(x + 1, y + 1, 62, 62);
    ctx.fillStyle = "#333b4850";
    for (const dx of [6, 58]) for (const dy of [6, 58]) ctx.fillRect(x + dx, y + dy, 2, 2);
  }
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}
export function batch(root, panels) {
  const tiles = panels.length ? tileMap() : null;
  const groups = new Map();
  for (const m of root.children.slice()) {
    if (!m.isMesh || m.name === "exhaust") continue;
    m.updateMatrix();
    const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
    geo.applyMatrix4(m.matrix);
    if (!groups.has(m.material)) groups.set(m.material, []);
    groups.get(m.material).push(geo);
    root.remove(m);
  }
  for (const [mat, geos] of groups) {
    const merged = mergeGeometries(geos);
    if (panels.includes(mat)) {
      // Project across contiguous faces and leave seams along changes in plane.
      const { position, normal, uv } = merged.attributes;
      const freq = mat === panels[1] ? 2.4 : 1.24;
      for (let i = 0; i < position.count; i += 3) {
        const x = Math.abs(normal.getX(i)),
          y = Math.abs(normal.getY(i)),
          z = Math.abs(normal.getZ(i));
        for (let j = i; j < i + 3; j++) {
          const a = x > y && x > z ? position.getY(j) : position.getX(j);
          const b = z > x && z > y ? position.getY(j) : position.getZ(j);
          uv.setXY(j, a * freq, b * freq);
        }
      }
      mat.map = tiles;
      mat.bumpMap = tiles;
      mat.bumpScale = 0.0012;
    }
    root.add(new T.Mesh(merged, mat));
    for (const g of geos) g.dispose();
  }
}

export function detailedHull(
  index,
  { part, box, tube, paint, engine, white, alloy, glass, dark, red, blue, tail, orange },
) {
  const rubber = paint(0x10131a, 0.03, 0.78),
    ceramic = paint(0x353943, 0.28, 0.67),
    chrome = paint(0xc3c8d0, 0.92, 0.22),
    bronze = paint(0xb07340, 0.82, 0.32);
  const lamp = new T.MeshBasicMaterial({ color: 0xe0f6ff });
  const tau = Math.PI * 2;
  function rail(material, points, r = 0.009) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    return part(
      new T.TubeGeometry(curve, Math.max(4, points.length * 3), r, 6, false),
      material,
      0,
      0,
      0,
    );
  }
  function hoop(mat, x, y, z, r, t) {
    return part(new T.TorusGeometry(r, t, 8, 48), mat, x, y, z);
  }
  // Sweep rounded cross sections along the longitudinal axis. The fourth
  // and fifth values describe vertical offset and section squareness.
  function hull(mat, profile, x = 0) {
    const p = [],
      idx = [],
      uv = [],
      N = 48;
    const power = (a, e) => Math.sign(a) * Math.abs(a) ** e;
    profile.forEach(([z, w, h, y = 0, e = 0.76], j) => {
      for (let i = 0; i < N; i++) {
        const a = (tau * i) / N;
        p.push(w * power(Math.cos(a), e), y + h * power(Math.sin(a), e), z);
        uv.push(i / N, j / profile.length);
        if (j) {
          const b = j * N + i,
            c = j * N + ((i + 1) % N);
          idx.push(b - N, c - N, b, b, c - N, c);
        }
      }
    });
    const last = (profile.length - 1) * N;
    for (let i = 1; i < N - 1; i++) idx.push(0, i + 1, i, last, last + i, last + i + 1);
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    part(geo, mat, x, 0, 0);
  }
  function plate(mat, outline, y, h, vertical = false) {
    const shape = new T.Shape(outline.map(([a, z]) => new T.Vector2(a, z)));
    const g = new T.ExtrudeGeometry(shape, {
      depth: h,
      bevelEnabled: true,
      bevelSize: 0.007,
      bevelThickness: 0.006,
      bevelSegments: 2,
    });
    g.rotateX(Math.PI / 2);
    g.translate(0, y + h / 2, 0);
    if (vertical) g.rotateZ(Math.PI / 2);
    part(g, mat, 0, 0, 0);
  }
  if (index === 1) {
    hull(red, [
      [-1.43, 0.42, 0.045, -0.13],
      [-1.39, 0.55, 0.106, -0.117],
      [-1.29, 0.63, 0.157, -0.096],
      [-1.1, 0.68, 0.193, -0.062],
      [-0.89, 0.693, 0.222, -0.05],
      [-0.63, 0.666, 0.206, -0.047],
      [-0.43, 0.637, 0.188, -0.066],
      [-0.15, 0.62, 0.17, -0.08],
      [0.19, 0.635, 0.18, -0.063],
      [0.5, 0.68, 0.21, -0.037],
      [0.81, 0.706, 0.248, -0.021],
      [1.05, 0.7, 0.241, -0.014],
      [1.24, 0.671, 0.206, 0.002],
      [1.35, 0.605, 0.17, 0.002],
      [1.4, 0.49, 0.117, 0.007],
    ]);
    box(rubber, 0, -0.224, 0, 1.16, 0.098, 2.54, 0.047);
    box(rubber, 0, 0.118, 0.073, 1.08, 0.13, 1.08, 0.062);
    box(ceramic, 0, 0.154, 0.01, 0.108, 0.116, 0.81);
    box(dark, 0, 0.164, -0.42, 0.99, 0.125, 0.24, 0.056);
    // Curved windscreen, pillars and open cockpit.
    hull(glass, [
      [-0.611, 0.49, 0.024, 0.157],
      [-0.553, 0.528, 0.05, 0.193],
      [-0.327, 0.49, 0.048, 0.385],
      [-0.264, 0.456, 0.022, 0.422],
    ]);
    rail(
      rubber,
      [
        [-0.51, 0.135, -0.61],
        [-0.49, 0.419, -0.29],
        [0, 0.451, -0.271],
        [0.49, 0.419, -0.29],
        [0.51, 0.135, -0.61],
      ],
      0.024,
    );
    hoop(rubber, -0.262, 0.254, -0.209, 0.104, 0.014).rotation.x = -0.36;
    box(chrome, -0.262, 0.245, -0.21, 0.18, 0.02, 0.025);
    box(rubber, 0, 0.053, 1.365, 1.093, 0.184, 0.083, 0.04);
    box(red, 0, 0.206, 1.269, 1.24, 0.038, 0.141, 0.017).rotation.x = -0.12;
    box(dark, 0, -0.151, 1.316, 1.04, 0.148, 0.115, 0.05);
    for (let j = -3; j <= 3; j++)
      box(rubber, j * 0.086, -0.205, 1.294, 0.014, 0.098, 0.246, 0.005).rotation.x = -0.14;
    box(chrome, 0, 0.04, 1.411, 0.218, 0.068, 0.013, 0.005);
    box(rubber, 0, -0.145, -1.412, 0.601, 0.09, 0.052, 0.025);
    for (const s of [-1, 1]) {
      const side = (m, points, r) =>
        rail(
          m,
          points.map(([x, y, z]) => [x * s, y, z]),
          r,
        );
      engine(s * 0.411, -0.163, 1.343, 0.087);
      box(rubber, s * 0.265, 0.257, 0.34, 0.362, 0.361, 0.154, 0.074).rotation.x = 0.27;
      box(ceramic, s * 0.265, 0.367, 0.393, 0.224, 0.185, 0.142, 0.066).rotation.x = 0.2;
      side(
        chrome,
        [
          [0.11, 0.2, 0.52],
          [0.155, 0.431, 0.54],
          [0.36, 0.431, 0.54],
          [0.418, 0.2, 0.52],
        ],
        0.025,
      );
      side(
        red,
        [
          [0.538, 0.12, -0.592],
          [0.519, 0.282, -0.439],
          [0.475, 0.426, -0.279],
        ],
        0.023,
      );
      side(
        chrome,
        [
          [0.561, 0.103, -0.434],
          [0.705, 0.208, -0.321],
        ],
        0.016,
      );
      box(red, s * 0.706, 0.218, -0.34, 0.157, 0.081, 0.12, 0.04);
      box(glass, s * 0.709, 0.222, -0.281, 0.12, 0.056, 0.014, 0.006);
      side(
        dark,
        [
          [0.655, -0.06, -0.586],
          [0.625, -0.082, -0.112],
          [0.657, -0.04, 0.351],
          [0.699, 0.035, 0.64],
        ],
        0.008,
      );
      side(
        red,
        [
          [0.596, -0.219, -0.683],
          [0.625, -0.214, 0.201],
          [0.663, -0.159, 0.636],
        ],
        0.034,
      );
      box(glass, s * 0.45, 0.036, -1.215, 0.185, 0.053, 0.322, 0.025).rotation.set(
        -0.36,
        s * -0.26,
        0,
      );
      box(lamp, s * 0.448, 0.019, -1.294, 0.158, 0.027, 0.067, 0.012).rotation.y = -s * 0.4;
      box(rubber, s * 0.57, -0.117, -1.317, 0.111, 0.057, 0.053);
      for (const x of [0.341, 0.495]) {
        const z = x > 0.4 ? 1.373 : 1.411;
        tube(chrome, s * x, 0.074, z, 0.069, 0.069, 0.028);
        tube(tail, s * x, 0.074, z + 0.017, 0.061, 0.061, 0.018);
        tube(dark, s * x, 0.074, z + 0.029, 0.04, 0.04, 0.012);
        hoop(tail, s * x, 0.074, z + 0.039, 0.034, 0.005);
      }
      for (const z of [-0.88, 0.887]) {
        const tire = (mat, r, x, w) => {
          tube(mat, s * x, -0.172, z, r, r, w).rotation.set(0, 0, Math.PI / 2);
        };
        tire(rubber, 0.255, 0.627, 0.204);
        for (let k = -2; k <= 2; k++) tire(ceramic, 0.256, 0.627 + k * 0.035, 0.005);
        tire(chrome, 0.183, 0.729, 0.022);
        tire(dark, 0.166, 0.742, 0.009);
        tire(alloy, 0.129, 0.749, 0.01);
        box(red, s * 0.758, -0.163, z + 0.101, 0.018, 0.12, 0.041);
        for (let j = 0; j < 10; j++) {
          const a = (j * tau) / 10;
          box(
            chrome,
            s * 0.771,
            -0.172 + 0.093 * Math.cos(a),
            z + 0.093 * Math.sin(a),
            0.017,
            0.168,
            0.018,
            0.005,
          ).rotation.x = a + 0.14;
        }
        tire(chrome, 0.049, 0.777, 0.015);
        tire(dark, 0.032, 0.786, 0.006);
        for (const [mat, r, w] of [
          [rubber, 0.273, 0.02],
          [red, 0.29, 0.024],
        ]) {
          const arc = part(
            new T.TorusGeometry(r, w, 7, 30, Math.PI * 1.05),
            mat,
            s * 0.686,
            -0.172,
            z,
          );
          arc.rotation.set(0, Math.PI / 2, 0);
        }
      }
    }
  } else if (index === 2) {
    // Orbiter with ceramic belly tiles, split cargo doors and a swept fin.
    hull(white, [
      [-1.72, 0.074, 0.071, -0.092],
      [-1.59, 0.212, 0.138, -0.059],
      [-1.34, 0.305, 0.228, 0],
      [-1.12, 0.355, 0.321, 0.044],
      [-0.94, 0.38, 0.365, 0.081],
      [-0.72, 0.388, 0.363, 0.085],
      [-0.45, 0.389, 0.33, 0.05],
      [-0.32, 0.387, 0.316, 0.036],
      [0.86, 0.386, 0.315, 0.036],
      [1.104, 0.368, 0.29, 0.017],
      [1.25, 0.31, 0.238, 0.023],
    ]);
    hull(rubber, [
      [-1.756, 0.045, 0.04, -0.095],
      [-1.682, 0.157, 0.105, -0.093],
      [-1.566, 0.22, 0.12, -0.105],
      [-1.325, 0.3, 0.079, -0.184],
      [-0.96, 0.375, 0.077, -0.231],
      [0.9, 0.389, 0.071, -0.222],
      [1.32, 0.317, 0.051, -0.209],
    ]);
    hull(glass, [
      [-1.31, 0.19, 0.035, 0.225],
      [-1.178, 0.309, 0.057, 0.303],
      [-1.075, 0.333, 0.043, 0.35],
      [-0.941, 0.305, 0.017, 0.377],
    ]);
    rail(
      white,
      [
        [0, 0.245, -1.345],
        [0, 0.375, -1.163],
        [0, 0.425, -1.029],
      ],
      0.014,
    );
    rail(
      ceramic,
      [
        [0, 0.366, -0.395],
        [0, 0.356, 0.18],
        [0, 0.355, 0.901],
      ],
      0.009,
    );
    for (let j = 0; j < 8; j++) {
      const z = -0.322 + j * 0.168;
      rail(
        alloy,
        [
          [-0.383, 0.043, z],
          [-0.31, 0.268, z],
          [0, 0.356, z],
          [0.31, 0.268, z],
          [0.383, 0.043, z],
        ],
        0.0055,
      );
    }
    plate(
      white,
      [
        [0.26, 0.39],
        [0.99, 1.05],
        [1.02, 1.285],
        [0.24, 1.194],
      ],
      0,
      0.079,
      true,
    );
    rail(
      rubber,
      [
        [0, 0.315, 0.417],
        [0, 0.966, 1.025],
        [0, 1.011, 1.267],
      ],
      0.033,
    );
    plate(
      dark,
      [
        [0.36, 1.121],
        [0.958, 1.202],
        [0.979, 1.291],
        [0.315, 1.263],
      ],
      0,
      0.09,
      true,
    );
    for (const s of [-1, 1]) {
      const wing = (mat, coords, y, h) =>
        plate(
          mat,
          coords.map(([x, z]) => [x * s, z]),
          y,
          h,
        );
      wing(
        white,
        [
          [0.289, -0.939],
          [0.64, -0.11],
          [1.623, 0.758],
          [1.633, 1.018],
          [0.344, 1.064],
        ],
        -0.144,
        0.095,
      );
      wing(
        rubber,
        [
          [0.326, -0.955],
          [0.674, -0.106],
          [1.659, 0.743],
          [1.656, 0.863],
          [0.61, -0.037],
        ],
        -0.14,
        0.106,
      );
      wing(
        ceramic,
        [
          [0.5, 0.839],
          [1.595, 0.879],
          [1.598, 1.063],
          [0.51, 1.11],
        ],
        -0.142,
        0.09,
      );
      for (let j = 0; j < 4; j++)
        box(alloy, s * (0.67 + 0.24 * j), -0.092, 0.963, 0.012, 0.012, 0.182, 0.004);
      box(s > 0 ? blue : tail, s * 1.635, -0.139, 0.931, 0.035, 0.059, 0.087);
      rail(
        white,
        [
          [s * 0.147, 0.254, -1.298],
          [s * 0.207, 0.375, -1.132],
          [s * 0.207, 0.409, -1.034],
        ],
        0.012,
      );
      for (const z of [-0.78, -0.581]) box(glass, s * 0.365, 0.204, z, 0.034, 0.111, 0.126, 0.016);
      hull(
        white,
        [
          [0.281, 0.059, 0.059, 0.118],
          [0.531, 0.134, 0.132, 0.156],
          [1.03, 0.153, 0.156, 0.171],
          [1.29, 0.127, 0.128, 0.19],
        ],
        s * 0.345,
      );
      for (const z of [0.75, 0.829, 0.908])
        box(rubber, s * 0.478, 0.209, z, 0.034, 0.061, 0.039, 0.006);
      engine(s * 0.335, 0.18, 1.305, 0.119);
      engine(s * 0.17, -0.091, 1.36, 0.155);
    }
    engine(0, 0.157, 1.364, 0.155);
  } else if (index === 3) {
    // Staged heavy launcher with strap-on boosters and a clustered thrust frame.
    const core = (x, r, start, end) => {
      tube(white, x, 0, (start + end) / 2, r, r, end - start);
      for (let i = 0; i <= 12; i++) {
        const z = start + ((end - start) * i) / 12;
        tube(
          i === 0 || i === 12 ? rubber : alloy,
          x,
          0,
          z,
          r + 0.002,
          r + 0.002,
          i === 0 || i === 12 ? 0.062 : 0.005,
        );
      }
      for (let j = 0; j < 12; j++) {
        const a = (j * tau) / 12;
        const px = x + Math.cos(a) * r,
          py = Math.sin(a) * r;
        tube(j % 3 ? alloy : white, px, py, (start + end) / 2, 0.006, 0.006, end - start);
        tube(chrome, px, py, end - 0.094, 0.009, 0.009, 0.148);
      }
      for (const z of [start + 0.145, end - 0.118])
        tube(dark, x, 0, z, r + 0.006, r + 0.006, 0.033);
    };
    core(0, 0.215, -1.056, 1.257);
    tube(rubber, 0, 0, -0.701, 0.219, 0.219, 0.22);
    tube(white, 0, 0, -1.149, 0.278, 0.219, 0.17);
    hull(white, [
      [-1.959, 0.012, 0.012, 0, 1],
      [-1.916, 0.105, 0.105, 0, 1],
      [-1.824, 0.187, 0.187, 0, 1],
      [-1.682, 0.251, 0.251, 0, 1],
      [-1.516, 0.278, 0.278, 0, 1],
      [-1.229, 0.278, 0.278, 0, 1],
    ]);
    tube(alloy, 0, 0, -1.235, 0.281, 0.281, 0.02);
    for (const side of [-1, 1]) {
      const x = side * 0.397;
      core(x, 0.157, -0.591, 1.241);
      hull(
        white,
        [
          [-1.031, 0.008, 0.008, 0, 1],
          [-0.922, 0.075, 0.075, 0, 1],
          [-0.76, 0.139, 0.139, 0, 1],
          [-0.59, 0.157, 0.157, 0, 1],
        ],
        x,
      );
      for (const z of [-0.41, 0.94]) box(chrome, side * 0.226, 0, z, 0.18, 0.116, 0.121);
      for (const z of [0.559, 0.594, 0.629]) tube(orange, x, 0, z, 0.161, 0.161, 0.02);
      for (let j = 0; j < 7; j++) {
        const a = (j * tau) / 7;
        engine(x + 0.101 * Math.cos(a), 0.101 * Math.sin(a), 1.324, 0.043, 0);
      }
      engine(x, 0, 1.318, 0.052, 0.148);
      for (let j = 0; j < 6; j++)
        box(dark, side * (0.532 + j * 0.022), 0, -0.342, 0.007, 0.019, 0.157, 0.003);
      for (const z of [-0.422, -0.378, -0.334, -0.29, -0.264])
        box(chrome, side * 0.597, 0, z, 0.147, 0.021, 0.007, 0.003);
    }
    engine(0, 0, 1.356, 0.083, 0.212);
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8;
      engine(Math.cos(a) * 0.148, Math.sin(a) * 0.148, 1.371, 0.055, 0);
    }
  } else {
    // Long-range survey vessel with concentric habitat rings and radiator banks.
    const cells = paint(0x183562, 0.62, 0.24);
    tube(ceramic, 0, 0, 0, 0.159, 0.222, 2.76);
    hull(alloy, [
      [-1.75, 0.077, 0.066],
      [-1.684, 0.191, 0.172],
      [-1.534, 0.275, 0.25],
      [-1.306, 0.312, 0.29],
      [-1.05, 0.221, 0.205],
      [-0.894, 0.215, 0.19],
    ]);
    tube(glass, 0, 0, -1.512, 0.274, 0.318, 0.128);
    for (const z of [-1.026, -0.821, -0.724, 0.75, 0.992, 1.142])
      tube(bronze, 0, 0, z, 0.234, 0.234, 0.056);
    for (let i = 0; i < 18; i++) {
      const a = (tau * i) / 18;
      tube(
        i % 3 ? alloy : bronze,
        0.19 * Math.cos(a),
        0.19 * Math.sin(a),
        0.022,
        0.018,
        0.018,
        1.435,
      );
    }
    for (const z of [-0.436, 0.158]) {
      hoop(chrome, 0, 0, z, 0.764, 0.033);
      hoop(dark, 0, 0, z, 0.688, 0.051);
      for (let j = 0; j < 24; j++) {
        const a = (j * tau) / 24;
        const x = Math.cos(a),
          y = Math.sin(a);
        box(
          j % 6 === 0 ? bronze : white,
          x * 0.746,
          y * 0.746,
          z,
          0.144,
          0.179,
          0.224,
          0.025,
        ).rotation.z = a;
        box(dark, x * 0.812, y * 0.812, z, 0.026, 0.141, 0.128, 0.011).rotation.z = a;
        box(
          j % 3 ? blue : lamp,
          x * 0.752,
          y * 0.752,
          z + 0.115,
          0.032,
          0.121,
          0.01,
          0.003,
        ).rotation.z = a;
        if (j % 4 === 0) {
          box(alloy, x * 0.421, y * 0.421, z, 0.529, 0.065, 0.103, 0.011).rotation.z = a;
          box(bronze, x * 0.421, y * 0.421, z + 0.057, 0.542, 0.024, 0.014, 0.005).rotation.z = a;
        }
      }
    }
    for (const s of [-1, 1]) {
      box(white, s * 0.616, 0, 0.797, 1.01, 0.161, 0.243).rotation.y = s * -0.19;
      for (let j = 0; j < 7; j++) {
        const z = 0.18 + j * 0.125;
        box(cells, s * 1.226, 0, z, 0.65, 0.041, 0.113, 0.006);
        box(chrome, s * 1.226, 0, z + 0.057, 0.666, 0.049, 0.009, 0.003);
      }
      for (let j = 0; j < 6; j++)
        box(alloy, s * (0.901 + 0.13 * j), 0, 0.555, 0.009, 0.052, 0.893, 0.002);
      tube(alloy, s * 0.811, 0, 0.832, 0.112, 0.156, 1.082);
      for (let i = 0; i < 9; i++)
        tube(i % 3 ? dark : bronze, s * 0.811, 0, 0.878 + 0.053 * i, 0.16, 0.16, 0.036);
      engine(s * 0.811, 0, 1.405, 0.153);
    }
    tube(dark, 0, 0, 1.206, 0.21, 0.328, 0.361);
    for (let i = 0; i < 6; i++) {
      const a = (tau * i) / 6;
      engine(0.229 * Math.cos(a), 0.229 * Math.sin(a), 1.416, 0.104);
    }
    engine(0, 0, 1.455, 0.111);
  }
}
