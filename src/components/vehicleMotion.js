// Velocities are scene units per second. Response rates are per second so
// throttling the renderer does not change the vehicle's handling.
export function vehicleLimit(profile, cruise, gap, settings) {
  const approach = profile.docking + Math.max(0, gap) * profile.approach;
  return (settings.braking ? Math.min(cruise, approach) : cruise) * settings.speed;
}

export function steerVehicle(velocity, input, profile, limit, boost, settings, dt) {
  const throttle = input.length();
  const brake = Math.exp(-profile.brake * dt);
  if (!throttle) {
    if (!settings.drift) velocity.multiplyScalar(brake);
    if (velocity.lengthSq() < 0.000025) velocity.setScalar(0);
    return;
  }

  // Separate forward and lateral momentum. Turning bleeds off side slip
  // while reversing first fires the brakes against the previous course.
  const forward = velocity.dot(input) / throttle;
  const slip = Math.exp(-profile.turn * dt);
  const target = limit * Math.min(1, throttle) * (boost ? 2 : 1);
  const gain = Math.expm1(profile.gain * dt * (boost ? 1.55 : 1));
  const impulse = ((profile.thrust * settings.speed) / profile.gain + Math.max(0, forward)) * gain;
  const next =
    forward > target
      ? target + (forward - target) * brake
      : Math.min(target, Math.min(0, forward) * brake + Math.max(0, forward) + impulse);
  velocity.multiplyScalar(slip).addScaledVector(input, (next - forward * slip) / throttle);
}
