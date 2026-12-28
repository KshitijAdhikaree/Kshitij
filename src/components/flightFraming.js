// A sphere of radius r at distance d subtends a half-angle asin(r/d).
// Size it against the narrower viewport dimension, leaving room for the HUD.
export function cameraRange(name, radius, aspect, tanHalfFov) {
  const horizontal = tanHalfFov * aspect;
  const globe = Math.hypot(1, 1 / (0.68 * Math.min(horizontal, tanHalfFov)));
  if (name !== "Saturn" && name !== "Uranus") return radius * globe;
  const ring = name === "Saturn" ? 2.29 : 1.65;
  return radius * Math.max(globe, ring * Math.hypot(1, 1 / (0.91 * horizontal)));
}

// Scale the chase boom and pilot together, so a small moon can fill the
// view without the camera backing away by several times the moon's radius.
export const chaseOffset = (range) => Math.min(5, range * 0.2);
// Bring the camera closer to the hull without enlarging it in the scene.
const vehicleChaseFactor = 0.45;

// Bring the chase camera in progressively, even when the destination is
// thousands of times smaller than the normal camera offset.
export function vehicleFraming(bodies, position, aspect, tanHalfFov, zoom) {
  let proximity = 0;
  let boom = 5;
  for (const body of bodies) {
    const range = position.distanceTo(body.position);
    const fit = cameraRange(body.name, body.scale.x, aspect, tanHalfFov);
    const inner = Math.max(fit, 5);
    const outer = Math.max(fit * 4, 45);
    if (range >= outer) continue;
    const t = Math.min(1, (outer - range) / (outer - inner));
    proximity = Math.max(proximity, t * t * (3 - 2 * t));
    // Stop shortening the boom once the body fills the arrival frame.
    boom = Math.min(boom, chaseOffset(Math.max(range, fit)));
  }
  const cruise = Math.max(3, zoom * 0.83);
  const chase = cruise * ((boom * vehicleChaseFactor * zoom) / (6 * cruise)) ** proximity;
  // Hulls are about three model units long, or 15% of the short screen
  // dimension at default zoom in the close chase view.
  const scale = (boom * tanHalfFov * Math.min(1, aspect) * 0.05) ** proximity;
  return { chase, scale, proximity };
}

export function stoppingRange(range, first, vehicle = false) {
  if (first) return range;
  return range - chaseOffset(range) * (vehicle ? vehicleChaseFactor : 1);
}
