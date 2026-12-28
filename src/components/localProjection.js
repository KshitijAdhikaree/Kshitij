// Top-down, like the atlas. Distance and zoom include altitude even though
// the drawing shows the X/Z plane. Never add a distant sector origin here.
export function localProjection({ bodies, velocity, yaw = 0 }, w, h, destination, previous, dt) {
  const cx = w / 2,
    cy = h / 2,
    radius = Math.min(cx, cy) * 0.76;
  let nearest = null;
  for (const [i, body] of bodies.entries()) {
    const range = Math.hypot(body.x, body.y, body.z);
    if (!nearest || range < nearest.range) nearest = { i, range };
  }
  const body = bodies[nearest.i];
  const target = Math.max(0.01, nearest.range * 1.25 + body.radius * 1.15);
  // Ease changes in magnification while keeping the nearest center in view.
  const span = previous
    ? Math.max(
        nearest.range * 1.08,
        target * Math.exp(Math.log(previous / target) * Math.exp(-8 * dt)),
      )
    : target;
  const unit = radius / span;
  const items = [];
  const order = new Set([nearest.i, destination, ...bodies.keys()]);
  for (const i of order) {
    if (i == null) continue;
    const b = bodies[i];
    const x = cx + b.x * unit,
      y = cy + b.z * unit;
    if (Math.hypot(x - cx, y - cy) > radius || Math.abs(b.y) > span * 2) continue;
    const size = Math.max(i === nearest.i ? 9 : 5, Math.min(radius * 0.36, b.radius * unit * 2));
    if (items.some((p) => Math.hypot(p.x - x, p.y - y) < (size + p.size) / 2 + 5)) continue;
    items.push({ i, x, y, size, range: Math.hypot(b.x, b.y, b.z) });
  }
  const [vx, , vz] = velocity;
  // North is -Z. Show the direction of travel, falling back to the view while stationary.
  const angle = Math.hypot(vx, vz) > 0.001 ? Math.atan2(vz, vx) : -Math.PI / 2 - yaw;
  let route = null;
  if (destination != null) {
    const { x, z } = bodies[destination];
    const scale = Math.min(unit, radius / (Math.hypot(x, z) || 1));
    route = { x: cx + x * scale, y: cy + z * scale };
  }
  return { cx, cy, radius, nearest, items, span, angle, route };
}
