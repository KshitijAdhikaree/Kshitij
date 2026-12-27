import { entries, AU, LY, horizon, names } from "./universeCatalog";
import { systems } from "./orbits";

export const levels = [
  ["Solar System", 35 * AU, 7],
  ["Outer reaches", 100000 * AU, names.indexOf("Oort Cloud")],
  ["Nearby stars", 46 * LY, names.indexOf("Sirius")],
  ["Milky Way", 95000 * LY, names.indexOf("Sagittarius A*")],
  ["Local Group", 4e6 * LY, names.indexOf("Andromeda")],
  ["Superclusters", 900e6 * LY, names.indexOf("Virgo Cluster")],
  ["Observable universe", horizon, names.indexOf("Observable horizon")],
];
export function levelFor(span) {
  const i = levels.findIndex(([, r], i) => span <= Math.sqrt(r * (levels[i + 1]?.[1] || Infinity)));
  return Math.max(0, i);
}
export function projection(data, state, w, h) {
  const { span, yaw, tilt, pan, focus } = state;
  const center = focus === -1 ? data.position : data.bodies[focus];
  const small = w < 740;
  const radius = Math.max(40, Math.min(w * (small ? 0.428 : 0.35), h * (small ? 0.32 : 0.41)));
  const cx = w * (small ? 0.5 : 0.54) + pan[0],
    cy = h * (small ? 0.47 : 0.472) + pan[1];
  const layer = levelFor(span);
  const overview = focus === 10 && span >= 18 * AU && span <= 40 * AU;
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    u = Math.sin(tilt),
    v = Math.cos(tilt);
  function project([x, y, z]) {
    x -= center[0];
    y -= center[1];
    z -= center[2];
    const r = Math.hypot(x, y, z);
    const f = r ? (radius * (r / span) ** (focus === 10 && span < 100 * AU ? 0.29 : 0.39)) / r : 0;
    return [cx + (x * c - z * s) * f, cy + ((x * s + z * c) * u - y * v) * f];
  }
  const points = data.bodies.map(project);
  // A minimum screen separation keeps the Moon independently selectable.
  if (overview) {
    const earth = points[7],
      moon = points[3];
    const angle = Math.atan2(moon[1] - earth[1], moon[0] - earth[0]);
    points[3] = earth.map(
      (v, j) => v + (small ? 28 : 49) * (j ? Math.sin(angle) : Math.cos(angle)),
    );
  }
  const ship = project(data.position);
  if (overview && data.ranges[3] < 180000) ship.splice(0, 2, ...points[3]);
  const heading = project(
    data.position.map(
      (x, i) => x + (data.velocity[i] / (Math.hypot(...data.velocity) || 1)) * span * 0.00001,
    ),
  );
  const route = [];
  if (state.destination != null)
    for (let j = 0; j <= 60; j++)
      route.push(
        project(
          data.position.map((x, i) => x + ((data.bodies[state.destination][i] - x) * j) / 60),
        ),
      );

  if (route.length) {
    route[0] = ship;
    route[route.length - 1] = points[state.destination];
  }
  const items = [];
  const used = [];
  const order = [
    ...new Set([state.selected, state.destination, focus, 10, ...entries.map((_, i) => i)]),
  ];
  for (const i of order) {
    if (i == null || i < 0) continue;
    const { name, type, parent } = entries[i];
    const [x, y] = points[i];
    const selected = i === state.selected;
    const priority = selected || i === state.destination;
    if (!priority && span >= 18 * AU && span <= 40 * AU && focus === 10 && i >= 11) continue;
    if (
      !priority &&
      i !== focus &&
      parent &&
      parent !== "Sun" &&
      i !== 3 &&
      focus !== names.indexOf(parent) &&
      span > AU
    )
      continue;
    if (x < 8 || x > w - 8 || y < 8 || y > h - 8) continue;
    if (!priority && !overview && (y < (small ? 124 : 88) || y > h - 104)) continue;
    if (
      !priority &&
      i !== focus &&
      used.some(([a, b]) => Math.hypot(x - a, y - b) < (small ? 24 : 37)) &&
      !(overview && i < 11)
    )
      continue;
    if (!priority && layer > 0 && i !== focus && Math.hypot(x - cx, y - cy) < radius * 0.105)
      continue;
    const diameter =
      ([28, 30, 15, 8, 22, 11, 17, 19, 23, 22, 42][i] ||
        { Galaxy: 30, Nebula: 25, Star: 17, "Black hole": 23 }[type] ||
        13) * (small ? 0.68 : 1);
    used.push([x, y]);
    items.push({ i, x, y, diameter: layer > 0 && i === 10 ? 13 : diameter, name });
  }
  const boxes = items.map(({ x, y, diameter: d }) => [x, y, d / 2 + 2, d / 2 + 2]);
  for (const item of items) {
    const { x, y, diameter: d, name } = item;
    const width = name.length * (small ? 2.7 : 3.35) + 5;
    const dy = d / 2 + (small ? 14 : 19),
      dx = d / 2 + width + 8;
    for (const [a, b] of [
      [0, dy],
      [0, -dy],
      [dx, 0],
      [-dx, 0],
      [dx, dy],
      [-dx, -dy],
      [dx, -dy],
      [-dx, dy],
    ]) {
      const l = x + a,
        t = y + b;
      if (
        l < width ||
        l > w - width ||
        t < 10 ||
        t > h - 10 ||
        boxes.some(([px, py, r, s]) => Math.abs(px - l) < width + r && Math.abs(py - t) < 8 + s)
      )
        continue;
      item.label = [a, b];
      boxes.push([l, t, width, 8]);
      break;
    }
  }
  return { ship, heading, items, points, project, radius, layer, route, w, h, small };
}

function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function paint(canvas, frame, state, data, stars) {
  const { project, radius, layer, w, h, points } = frame;
  const ratio = Math.min(window.devicePixelRatio, 2);
  const ctx = canvas.getContext("2d");
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const rand = random(41);
  function dot(x, y, size, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, size, size);
  }
  function halo(x, y, r, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "transparent");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < (w * h) / 410; i++) {
    const x = rand() * w,
      y = rand() * h;
    dot(x, y, rand() ** 5 * 1.5 + 0.45, rand() > 0.86 ? "#e4f6ffb0" : "#a5c2f959");
  }
  const line = (a, b, color) => {
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  if (layer < 3) {
    for (const [i, { name, parent, type }] of entries.entries()) {
      const r = systems[name][1];
      const origin = data.bodies[names.indexOf(parent || "Sun")];
      const center = state.focus < 0 ? data.position : data.bodies[state.focus];
      if (
        !r ||
        r > state.span * 7 ||
        r < state.span * 0.00012 ||
        type === "Region" ||
        (i >= 11 && parent === "Sun" && state.selected !== i)
      )
        continue;
      if (Math.hypot(...origin.map((x, j) => x - center[j])) > state.span * 4 + r) continue;
      ctx.beginPath();
      for (let j = 0; j <= 180; j++) {
        const a = (j * Math.PI) / 90;
        const p = project([origin[0] + Math.sin(a) * r, origin[1], origin[2] + Math.cos(a) * r]);
        ctx.lineTo(...p);
      }
      ctx.strokeStyle = i === state.selected ? "#ffbc8588" : "#90b6de42";
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
    for (const [distance, width] of [
      [2.7, 0.9],
      [42, 16],
      [50000, 88000],
    ]) {
      if (distance * AU > state.span * 5 || distance * AU < state.span * 0.005) continue;
      for (let i = 0; i < 1900; i++) {
        const r = (distance + (rand() - 0.5) * width) * AU,
          a = rand() * 6.283;
        const p = project([
          r * Math.cos(a),
          r * (rand() - 0.5) * (distance > 100 ? 1.8 : 0.1),
          r * Math.sin(a),
        ]);
        dot(...p, rand() + 0.35, "#c2d5e947");
      }
    }
    if (layer === 0) halo(...points[10], radius * 0.62, "#e69e4724");
  }
  if (layer >= 2 && layer <= 3)
    for (const [x, y, z, m, b] of stars) {
      const p = project([(0.9175 * y + 0.3978 * z) * LY, (0.9175 * z - 0.3978 * y) * LY, x * LY]);
      if (Math.hypot(p[0] - points[10][0], p[1] - points[10][1]) > 8)
        dot(...p, Math.max(0.6, 1.9 - m * 0.16), b > 0.8 ? "#ffdab381" : "#b1d2ff99");
    }
  if (layer === 3 || layer === 4) {
    const center = data.bodies[names.indexOf("Sagittarius A*")],
      angle = Math.atan2(-center[2], -center[0]);
    const xx = [Math.cos(angle), 0, Math.sin(angle)],
      yy = [0.5 * xx[2], 0.866, -0.5 * xx[0]];
    for (let i = 0; i < 10500; i++) {
      const r = rand() ** 1.45,
        a = r * 6.3 + ((i % 4) * Math.PI) / 2 + (rand() + rand() - 1) * 0.92;
      const p = project(
        center.map(
          (v, j) =>
            v +
            52000 * LY * (r * (xx[j] * Math.cos(a) + yy[j] * Math.sin(a)) + (rand() - 0.5) * 0.038),
        ),
      );
      dot(...p, rand() * 1.7, r < 0.27 ? "#ffd5ae98" : "#93baff73");
    }
    halo(...project(center), radius * 0.23, "#ffa98555");
  }
  if (layer >= 5) {
    const nodes = Array.from({ length: 170 }, () =>
      Array.from({ length: 3 }, () => rand() * 2 - 1),
    ).filter((p) => Math.hypot(...p) < 1);
    for (const [i, p] of nodes.entries()) {
      const a = project(p.map((v) => v * state.span));
      halo(...a, 22, "#80b4ff27");
      for (const q of nodes.slice(i + 1)) {
        if (Math.hypot(...p.map((v, j) => v - q[j])) > 0.43) continue;
        const b = project(q.map((v) => v * state.span));
        line(a, b, "#a0b9ff13");
        for (let j = 0; j < 40; j++) {
          const f = rand(),
            off = () => 10 * (rand() + rand() - 1);
          dot(
            a[0] + (b[0] - a[0]) * f + off(),
            a[1] + (b[1] - a[1]) * f + off(),
            rand() * 1.45,
            "#b9cbff62",
          );
        }
      }
    }
  }
}
