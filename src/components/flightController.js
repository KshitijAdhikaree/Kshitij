// Rescale radial travel after the dead zone, including diagonal deflection.
export function stick(x, y, settings) {
  const r = Math.hypot(x, y),
    dead = settings.deadZone / 100;
  if (!Number.isFinite(r) || r <= dead) return [0, 0];
  const gain = Math.min(1, ((r - dead) / (1 - dead)) * settings.stickSensitivity) / r;
  return [x * gain, y * gain];
}
export function gamepad() {
  try {
    return Array.from(navigator.getGamepads?.() || []).find(
      (p) => p?.connected && p.mapping === "standard",
    );
  } catch {
    return null;
  }
}
export function flightController(view, host) {
  let previous = [],
    lastPad = null,
    lastBoost = false,
    nextMove = 0,
    focus = null,
    paused = false;
  function unfocus() {
    focus?.removeAttribute("data-pad-focus");
    focus = null;
  }
  function clear() {
    previous = [];
    lastBoost = false;
    unfocus();
  }
  function blur() {
    paused = true;
    clear();
  }
  function resume() {
    paused = false;
  }
  window.addEventListener("blur", blur);
  window.addEventListener("focus", resume);
  host.addEventListener("pointerdown", unfocus);
  function pulse(strength, duration) {
    const actuator = lastPad?.vibrationActuator;
    if (
      !view.settings.vibration ||
      !view.settings.controller ||
      !actuator?.playEffect ||
      paused ||
      document.hidden
    )
      return;
    try {
      actuator
        .playEffect("dual-rumble", {
          duration,
          startDelay: 0,
          weakMagnitude: strength,
          strongMagnitude: strength * 0.6,
        })
        ?.catch(() => {});
    } catch {
      /* Some connected devices expose an actuator without dual rumble. */
    }
  }
  function menu(panel, pressed, held, now) {
    const grid = panel.querySelector(".destinations, .fleet-list");
    const buttons = Array.from((grid || panel).querySelectorAll("button:not(:disabled)")).filter(
      (b) => b.getClientRects().length,
    );
    const across = grid ? 2 : 1;
    const step = held(12) ? -across : held(13) ? across : held(14) ? -1 : held(15) ? 1 : 0;
    if (!step) nextMove = 0;
    if (step && now >= nextMove && buttons.length) {
      const index = buttons.indexOf(focus);
      const next = index < 0 ? 0 : Math.min(buttons.length - 1, Math.max(0, index + step));
      unfocus();
      focus = buttons[next];
      focus.dataset.padFocus = "";
      focus.focus({ preventScroll: true });
      focus.scrollIntoView({ block: "nearest" });
      nextMove = now + (nextMove ? 155 : 340);
    }
    if (pressed(0) && focus && panel.contains(focus)) focus.click();
  }
  // Edge detection stays per device so a held stick cannot mask a fresh one.
  const active = new Set(),
    suppressed = new Set();
  function signal(id, value) {
    if (!value) {
      active.delete(id);
      suppressed.delete(id);
      return false;
    }
    if (view.cinematic) {
      if (!view.skipReveal?.(active.has(id))) suppressed.add(id);
    }
    active.add(id);
    return !suppressed.has(id);
  }
  function read(now) {
    const settings = view.settings;
    const pad = settings.controller && !paused && !document.hidden ? gamepad() : null;
    const panel = host.querySelector("#orbit-destinations");
    const blocked = panel && !Number.isInteger(view.panel) && !panel.matches('[data-mini="true"]');
    const touch = view.touch || {};
    let move = stick(touch.move?.[0] || 0, touch.move?.[1] || 0, settings);
    let look = stick(touch.look?.[0] || 0, touch.look?.[1] || 0, settings);
    let rise = Number(!!touch.up) - Number(!!touch.down),
      boost = !!touch.boost;
    if (!signal("touchFlight", move[0] || move[1])) move = [0, 0];
    if (!signal("touchLook", look[0] || look[1])) look = [0, 0];
    rise = Number(signal("touchUp", touch.up)) - Number(signal("touchDown", touch.down));
    if (pad?.index !== lastPad?.index || pad?.id !== lastPad?.id) {
      clear();
      for (const key of ["left", "right", "lt", "rt"]) signal(key, false);
    }
    lastPad = pad;
    if (pad) {
      const buttons = pad.buttons.map((b) => b.pressed);
      const held = (i) => buttons[i],
        pressed = (i) => held(i) && !previous[i];
      if (!view.cinematic) {
        if (pressed(1)) {
          if (view.target != null) view.endFlight();
          else view.close();
        } else if (pressed(2)) view.toggleChart();
        else if (pressed(9)) view.toggleMap();
        else if (blocked) menu(panel, pressed, held, now);
        if (pressed(3)) view.toggleCamera();
      }
      if (!blocked) {
        if (focus) unfocus();
        const [x, y] = stick(pad.axes[0], pad.axes[1], settings);
        const [rx, ry] = stick(pad.axes[2], pad.axes[3], settings);
        if (signal("left", x || y)) move = [move[0] + x, move[1] + y];
        if (signal("right", rx || ry)) look = [look[0] + rx, look[1] + ry];
        const trigger = (i) => Math.max(0, ((pad.buttons[i]?.value || 0) - 0.05) / 0.95);
        if (signal("rt", trigger(7))) rise += trigger(7);
        if (signal("lt", trigger(6))) rise -= trigger(6);
        boost ||= held(0) && (!previous[0] || lastBoost);
        if (!view.cinematic && boost && !lastBoost) pulse(0.55, 115);
      }
      previous = buttons;
    }
    lastBoost = !!boost;
    return { move, look, rise, boost };
  }
  function dispose() {
    clear();
    window.removeEventListener("blur", blur);
    window.removeEventListener("focus", resume);
    host.removeEventListener("pointerdown", unfocus);
  }
  return { read, dispose, pulse };
}
