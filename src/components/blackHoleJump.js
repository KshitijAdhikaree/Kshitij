import * as T from "three";
import { catalog, entries, horizon } from "./universeCatalog";
import { coordinate, sector } from "./deepSpace";
import { kmPerUnit } from "./orbits";
import { formatDistance } from "./spaceDistance";

export function arrivalTitle(exit, earth) {
  const offset = exit.position.clone().sub(earth);
  const distance = formatDistance(offset.length() * kmPerUnit)
    .replace(" Gly", " billion light-years")
    .replace(" Mly", " million light-years")
    .replace(" kly", " thousand light-years")
    .replace(" ly", " light-years");
  // Invert the catalog's equatorial-to-ecliptic rotation for unnamed exits.
  const angle = T.MathUtils.degToRad(23.439);
  const y = offset.x * Math.cos(angle) - offset.y * Math.sin(angle);
  const z = offset.x * Math.sin(angle) + offset.y * Math.cos(angle);
  const ra = (T.MathUtils.radToDeg(Math.atan2(y, offset.z)) + 360) % 360;
  const dec = T.MathUtils.radToDeg(Math.atan2(z, Math.hypot(offset.z, y)));
  return {
    label: exit.name
      ? "Nearby " + catalog[exit.name].type.toLowerCase()
      : `RA ${ra.toFixed(2)}°   DEC ${dec.toFixed(2)}°`,
    title: exit.name || "Deep space",
    distance: distance + " from Earth",
  };
}

export const isHole = (body) => catalog[body.name].type === "Black hole";
export const hullClearance = (radius) => radius + Math.min(1.45, radius * 0.22);
export const observation = (body) =>
  isHole(body) ? body.scale.x * 3 : hullClearance(body.scale.x);
export const threshold = (body) => body.scale.x * 1.12;
const smooth = (x, lo = 0, hi = 1) => T.MathUtils.smoothstep(x, lo, hi);
const up = new T.Vector3(0, 1, 0);

// Evaluate the first contact on the segment, including a frame that starts
// outside the entire capture zone and ends beyond the far side.
export function crossing(start, velocity, dt, center, radius) {
  const relative = new T.Vector3().subVectors(start, center);
  const length = velocity.length();
  if (relative.lengthSq() <= radius * radius) return 0;
  if (!length) return Infinity;
  const along = -relative.dot(velocity) / length;
  if (along < 0 || along > length * dt + radius) return Infinity;
  const chord = radius * radius - relative.addScaledVector(velocity, along / length).lengthSq();
  if (chord < 0) return Infinity;
  const t = (along - Math.sqrt(chord)) / length;
  return t <= dt ? t : Infinity;
}
export function captureField(body, position, velocity, dt, boost) {
  const inward = new T.Vector3().subVectors(body.position, position);
  const radius = inward.length(),
    outer = observation(body);
  if (radius > outer + 0.05) return;
  const depth = 1 - smooth(radius, threshold(body), outer);
  // The outer edge is a stable observation point. A pilot can still boost out.
  const desired = body.scale.x * (0.13 + depth * 1.22);
  const normal = inward.normalize();
  const approach = velocity.dot(normal);
  const cap = body.scale.x * (boost ? 2 : 1.03);
  velocity.clampLength(0, cap);
  if (radius >= outer - 0.025 || (approach < 0 && boost)) return;
  velocity.addScaledVector(normal, desired * (1 - Math.exp(-dt * 9)));
}

const scenery = entries.filter((e) => ["Planet", "Galaxy", "Nebula", "Star"].includes(e.type));
export function chooseExit(worlds, rotation, time, recent = [], random = Math.random) {
  const landmark = random() < 0.57;
  const point = new T.Vector3();
  const safe = (origin, position) =>
    origin.length() + position.length() < horizon - 65536 &&
    worlds.every((body) => {
      coordinate(body.name, time, origin, point);
      const min = Math.max(observation(body) + 18, body.scale.x * 2.4);
      return point.distanceTo(position) > min;
    });
  const angles = new T.Vector3(0.23, 0.19, 1).normalize().applyQuaternion(rotation);
  for (let i = 0; i < 25; i++) {
    const item = landmark ? scenery[Math.floor(random() * scenery.length)] : null;
    if (item && recent.includes(item.name)) continue;
    const origin = new T.Vector3(),
      position = new T.Vector3();
    if (item) {
      origin.fromArray(sector(item.name));
      const body = worlds.find((w) => w.name === item.name);
      coordinate(item.name, time, origin, position);
      position.addScaledVector(angles, -Math.max(27, body.scale.x * 3.35));
    } else {
      const phi = 2 * Math.PI * random(),
        cos = 2 * random() - 1;
      origin.setFromSphericalCoords(horizon * Math.cbrt(random()), Math.acos(cos), phi);
      if (
        recent.some(
          (p) => Array.isArray(p) && point.fromArray(p).distanceTo(origin) < horizon * 0.03,
        )
      )
        continue;
    }
    if (safe(origin, position)) return { origin, position, name: item?.name, seed: random() };
  }
  // Isolated fallback with no local planets or black holes.
  const name =
    ["Vega", "Sirius", "Polaris", "Betelgeuse"].find((n) => !recent.includes(n)) || "Vega";
  return {
    origin: new T.Vector3().fromArray(sector(name)),
    position: angles.multiplyScalar(-40),
    name,
    seed: random(),
  };
}

export function beginJump(body, position, camera, rotation, exit, quiet) {
  const relative = position.clone().sub(body.position);
  const axis = relative.clone().normalize().cross(up);
  if (axis.lengthSq() < 0.001) axis.set(1, 0, 0);
  axis.normalize().applyAxisAngle(relative.clone().normalize(), 0.75);
  return {
    body,
    relative,
    axis,
    rotation,
    exit,
    quiet,
    startCamera: camera.position.clone(),
    startOrientation: camera.quaternion.clone(),
    time: 0,
    landed: false,
    skip: null,
    fade: 0,
    stretch: 0,
    entry: 0,
    reveal: 0,
    blackout: quiet ? 0.42 : 3.25,
    emerge: quiet ? 0.55 : 3.5,
    end: quiet ? 4.25 : 9.5,
  };
}
export function advanceJump(j, dt, position, velocity) {
  // Always render the transfer under an opaque frame, even at low frame rates.
  j.time = Math.min(j.landed ? j.end : j.blackout, j.time + dt);
  const t = j.time;
  j.entry = smooth(t, 0, j.blackout);
  j.reveal = smooth(t, j.emerge, j.emerge + (j.quiet ? 0.34 : 1));
  j.fade = smooth(t, j.quiet ? 0 : 2.36, j.quiet ? 0.36 : 3) * (1 - j.reveal);
  j.stretch = j.quiet ? 0 : smooth(t, 0.36, 2.76) * (1 - j.reveal);
  if (t < j.blackout) {
    if (!j.quiet) {
      const before = position.clone();
      const f = 1 - (1 - t / j.blackout) ** 1.65;
      position
        .copy(j.relative)
        .applyAxisAngle(j.axis, 5.6 * f * f)
        .multiplyScalar(1 - 0.98 * f)
        .add(j.body.position);
      velocity.subVectors(position, before).divideScalar(Math.max(dt, 0.001));
    }
    return false;
  }
  if (!j.landed) {
    j.landed = true;
    position.copy(j.exit.position);
    velocity.setScalar(0);
    return true;
  }
  return false;
}

export function frameJump(j, camera, pilot, ride, first) {
  const t = j.time;
  if (!j.landed) {
    if (j.quiet) {
      camera.position.copy(j.startCamera);
      camera.quaternion.copy(j.startOrientation);
      return;
    }
    // Let the ship peel away from the chase camera while the disk fills the frame.
    const p = smooth(t, 0, 2.98);
    const vantage = j.relative
      .clone()
      .normalize()
      .multiplyScalar(j.body.scale.x * (2.5 - 1.45 * p))
      .add(j.body.position);
    camera.position.lerpVectors(j.startCamera, vantage, smooth(t, 0, 1.35));
    camera.lookAt(j.body.position);
    camera.quaternion.slerp(j.startOrientation, 1 - smooth(t, 0, 0.75));
    camera.rotateZ(-p * 0.37);
    pilot.visible = !first || t > 0.44;
    pilot.scale.multiplyScalar(1 - 0.98 * smooth(t, 0.38, 2.72));
    pilot.rotateZ(p * 4.5);
    return;
  }
  const normalPosition = camera.position.clone(),
    normalOrientation = camera.quaternion.clone();
  const elapsed = Math.max(0, t - j.emerge);
  const cut = j.skip == null ? elapsed : Math.max(0, j.skip - j.emerge);
  const orbit = j.quiet ? 0 : smooth(cut, 3, 5.65);
  let blend =
    j.skip != null
      ? smooth(t - j.skip, 0, 0.42)
      : smooth(t, j.end - (j.quiet ? 0.45 : 0.52), j.end);
  if (j.quiet || j.skip != null) {
    j.fade = Math.max(j.fade, smooth(blend, 0, 0.35) * (1 - smooth(blend, 0.65, 1)));
    if (blend >= 0.5) return;
    blend = 0;
  }
  const angle = (Math.PI - 0.28) * (1 - orbit);
  const fit =
    Math.max(1, Math.min(1.7, 0.88 / camera.aspect)) *
    Math.max(1, 0.56 / Math.tan((camera.fov * Math.PI) / 360));
  const radius =
    (ride ? 4.1 : 2.95) * fit * (j.quiet ? 1 : 1.24 - 0.34 * smooth(cut, 0, 3) + 0.4 * orbit);
  const lift = 0.11 + 0.18 * Math.sin(orbit * Math.PI);
  const local = new T.Vector3(Math.sin(angle), lift, Math.cos(angle)).normalize();
  const target = pilot.position.clone().addScaledVector(up, ride ? 0.18 : 0.12);
  const offset = local.applyQuaternion(j.rotation);
  const normalDelta = normalPosition.clone().sub(target);
  if (blend > 0 && !first) {
    const correction = new T.Quaternion().setFromUnitVectors(
      offset,
      normalDelta.clone().normalize(),
    );
    offset.applyQuaternion(new T.Quaternion().slerp(correction, blend));
  }
  camera.position
    .copy(target)
    .addScaledVector(offset, T.MathUtils.lerp(radius, first ? 0 : normalDelta.length(), blend));
  camera.lookAt(target);
  if (first) camera.position.lerp(normalPosition, blend);
  camera.quaternion.slerp(normalOrientation, blend);
  pilot.visible = !first || camera.position.distanceTo(pilot.position) > 1.85;
  if (first && blend > 0.35) pilot.scale.multiplyScalar(1 - smooth(blend, 0.35, 0.73));
}
