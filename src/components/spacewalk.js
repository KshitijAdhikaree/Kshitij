// Tune manual flight in scene units (roughly one suit length) per second.
// Interplanetary transit uses its own cruise speed and route planner.
export function spacewalkLimit(clearance, settings) {
  const gap = Math.max(0, clearance);
  const speed = settings.braking ? 0.75 + 0.28 * gap : Infinity;
  return Math.min(32, speed) * settings.speed;
}

export function steerSuit(velocity, input, limit, boost, settings, dt) {
  const magnitude = input.length();
  const throttle = Math.min(1, magnitude);
  if (!throttle && settings.drift) return;

  // Bound acceleration independently of the available cruise speed. Tapping
  // a key in empty space should give the same small nudge as at a planet.
  const speed = velocity.length();
  const target = limit * throttle * (boost ? 2 : 1);
  const response = throttle ? 3.4 : 4.8;
  const blend = 1 - Math.exp(-response * dt);
  const gain = Math.expm1(0.95 * dt * (boost ? 1.65 : 1));
  const impulse = Math.min(target * blend, speed * blend + (2.2 * settings.speed + speed) * gain);
  velocity.multiplyScalar(1 - blend);
  if (magnitude) velocity.addScaledVector(input, impulse / magnitude);
  if (!throttle && velocity.lengthSq() < 0.000025) velocity.setScalar(0);
}
