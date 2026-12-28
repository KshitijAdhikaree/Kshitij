import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { entries, drives, AU, horizon, names, kmPerUnit } from "./universeCatalog";
import { formatDistance, formatETA } from "./spaceDistance";
import { levels, levelFor, paint, projection } from "./atlasProjection";
import { systems } from "./orbits";
import FlightPanelHeader from "./FlightPanelHeader";
import { epoch } from "./planetOrbits";
import MiniMap from "./MiniMap";
import { population, regions } from "./solarRegions";

const paths = {
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6",
  close: "M6 6l12 12M6 18L18 6",
  mini: "M5 12h14",
  plus: "M5 12h14M12 5v14",
  locate:
    "M12 2v4m0 12v4M2 12h4m12 0h4M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  reset: "M4 11a8 8 0 1 1 2 6M4 5v6h6",
  layers: "M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5",
  info: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.5",
};
function Icon({ id }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[id]} />
    </svg>
  );
}
function Control({ id, label, action }) {
  return (
    <button className="ua-icon" title={label} aria-label={label} onClick={action}>
      <Icon id={id} />
    </button>
  );
}
const regionIcons = new Map();
function Globe({ i }) {
  const { name, file, color, type, surface } = entries[i];
  if (type === "Region") {
    if (!regionIcons.has(name)) {
      const { outer, tint } = regions[name];
      const path = population(name).slice(0, 330).map(([x, y, z]) => {
        const u = Math.round(48 * x / outer);
        const v = Math.round(48 * (0.5 * z - 0.866 * y) / outer);
        return `M${u} ${v}h.1`;
      }).join("");
      regionIcons.set(name, (
        <svg className="ua-globe" data-kind="Region" viewBox="-52 -52 104 104" aria-hidden="true">
          <path d={path} stroke={tint} strokeWidth="4" strokeLinecap="round" />
        </svg>
      ));
    }
    return regionIcons.get(name);
  }
  return (
    <i
      className="ua-globe"
      data-kind={type}
      style={{
        "--tone": color,
        backgroundImage: file || surface ? "url(/planets/" + (surface || "1k_" + file) + ".webp)" : undefined,
      }}
    />
  );
}
function initial(data, destination) {
  const far = Math.max(
    Math.hypot(...data.position),
    destination == null ? 0 : Math.hypot(...data.bodies[destination]),
  );
  const layer = levels.findIndex(([, r]) => r >= far * 0.999);
  return {
    yaw: -0.04,
    tilt: Math.PI / 2,
    span: levels[layer < 0 ? 6 : layer][1],
    pan: [0, 0],
    focus: 10,
    selected: null,
  };
}
export default function AstronomicalMap({
  flight,
  destination,
  navigate,
  close,
  change,
  mini,
  expand,
}) {
  const root = useRef(),
    canvas = useRef(),
    zoomFrame = useRef(),
    zoomMotion = useRef(),
    latest = useRef(),
    pointers = useRef(new Map()),
    tap = useRef(null),
    stars = useRef([]);
  const [snap, setSnap] = useState(null),
    [state, set] = useState(null),
    [query, search] = useState(""),
    [open, show] = useState(false),
    [speed, setSpeed] = useState(flight.current.settings.clock),
    [info, about] = useState(false);
  const clock = useRef({ speed });
  const dock = useRef();
  const [dockTop, setDockTop] = useState(null);
  const [size, resize] = useState([1, 1]);
  const [drive, selectDrive] = useState(flight.current.drive || "Auto");
  useEffect(() => {
    if (mini) return;
    const observer = new ResizeObserver(([e]) =>
      resize([e.contentRect.width, e.contentRect.height]),
    );
    observer.observe(root.current);
    const refresh = () => {
      const data = flight.current.mapSnapshot?.();
      if (data) {
        setSnap(data);
        set((s) => s || initial(data, destination));
      }
    };
    refresh();
    const timer = setInterval(refresh, speed >= 3600 ? 50 : 200);
    return () => {
      observer.disconnect();
      clearInterval(timer);
    };
  }, [flight, destination, speed, mini]);
  useEffect(() => {
    const view = flight.current;
    view.fullMap = !mini;
    view.miniMap = mini;
    if (!mini) view.mapClock = clock.current;
    const controls = [...root.current.parentElement.children].filter(
      (el) => el !== root.current && el.matches("a,canvas,nav,.orbit-tools,.orbit-utilities"),
    );
    if (!mini) controls.forEach((el) => (el.inert = true));
    return () => {
      view.fullMap = false;
      view.miniMap = false;
      delete view.mapClock;
      controls.forEach((el) => (el.inert = false));
    };
  }, [flight, mini]);
  const layer = levelFor(state?.span || 1);
  const activeLevel = state?.zoomTarget ?? layer;
  function stopZoom() {
    cancelAnimationFrame(zoomFrame.current);
    zoomFrame.current = undefined;
    zoomMotion.current = undefined;
  }
  useEffect(() => () => cancelAnimationFrame(zoomFrame.current), []);
  function manualView(update) {
    stopZoom();
    set((previous) => ({
      ...update(previous),
      zoomTarget: undefined,
    }));
  }
  useEffect(() => {
    if (layer < 2 || layer > 3 || stars.current.length) return;
    const controller = new AbortController();
    fetch("/planets/hyg.json", { signal: controller.signal })
      .then((r) => r.json())
      .then((rows) => {
        stars.current = rows;
      })
      .catch(() => {});
    return () => controller.abort();
  }, [layer]);
  const compact = !mini && !!state && size[0] <= 600;
  useLayoutEffect(() => {
    if (!compact) return;
    const card = dock.current;
    const update = () => {
      if (card.childElementCount) setDockTop(card.offsetTop);
    };
    const observer = new ResizeObserver(update);
    observer.observe(card);
    update();
    return () => observer.disconnect();
  }, [compact, size]);
  const frame =
    !mini && state && snap
      ? projection(snap, { ...state, destination, dockTop: compact ? dockTop : null }, ...size)
      : null;
  const planets =
    !!frame && !mini && !!flight.current.drawPlanets && frame.items.some((item) => item.model);
  useLayoutEffect(() => {
    if (!frame) return;
    latest.current = snap;
    if (planets) flight.current.drawPlanets?.(frame, state);
    paint(canvas.current, frame, state, snap, stars.current, planets);
  }, [flight, frame, planets, state, snap]);
  function anchorAt(x, y) {
    if (!frame || state.selected != null) return null;
    const rect = canvas.current.getBoundingClientRect();
    return [x - rect.left - frame.origin[0], y - rect.top - frame.origin[1]];
  }
  // Keep a single, critically damped log-scale motion alive across wheel events,
  // pinch updates and button taps. New input changes the goal, not the camera.
  function zoom(factor, dx = 0, dy = 0, anchor = null) {
    if (!frame) return;
    let motion = zoomMotion.current;
    // Stop at a full-body view rather than freezing model size as the scale changes.
    const body = entries[state.selected ?? state.focus];
    const clearance = body?.name === "Saturn" ? 3.1 : 1.55;
    const minimum = Math.max(0.0001, ((body?.radius || 0) * clearance) / kmPerUnit);
    const inward = factor < 1;
    // Fingers report separately. Keep both deltas even when a two-finger
    // pan briefly increases the distance and then decreases it again.
    const pinch = anchor != null && pointers.current.size === 2;
    const continuing = motion && (pinch ? motion.pinch : motion.inward === inward);
    const span = Math.max(
      Math.min(state.span, minimum),
      Math.min(horizon, (continuing ? motion.goal : state.span) * factor),
    );
    const instant = reduced || matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (continuing && (!instant || pinch)) {
      motion.goal = span;
      motion.anchor = anchor;
      motion.pan[0] += dx;
      motion.pan[1] += dy;
      return;
    }
    stopZoom();
    dismiss();
    // Only inward motion steers toward a selection. Widen the current
    // view in place on reversal, discarding the previous gesture's goal.
    const track = inward && state.selected != null;
    const focus = track ? state.selected : state.focus;
    const base = { ...state, zoomTarget: undefined };
    motion = {
      inward,
      pinch,
      anchor,
      span: state.span,
      elapsed: 0,
      goal: span,
      log: Math.log(state.span),
      velocity: 0,
      last: performance.now(),
      pan: [dx, dy],
    };
    zoomMotion.current = motion;
    function tick(now) {
      const dt = Math.max(0, Math.min((now - motion.last) / 1000, 0.04));
      motion.last = now;
      // Limit travel per frame during long wheel bursts, especially near a surface.
      const limit = inward ? 1.45 : 1.9;
      const goal = Math.max(
        motion.log - limit,
        Math.min(motion.log + limit, Math.log(motion.goal)),
      );
      const error = motion.log - goal;
      motion.elapsed += dt;
      const rate = track ? 5.5 : 8;
      const slope = motion.velocity + rate * error;
      const decay = Math.exp(-rate * dt);
      motion.log = goal + (error + slope * dt) * decay;
      motion.velocity = (motion.velocity - rate * slope * dt) * decay;
      const settled = instant || (Math.abs(error) < 0.0003 && Math.abs(motion.velocity) < 0.003);
      const radius = settled ? motion.goal : Math.exp(motion.log);
      if (motion.anchor) {
        // Apply the midpoint translation before scaling around its new position.
        const delta = motion.span / radius - 1;
        for (let i = 0; i < 2; i++) {
          motion.pan[i] += (base.pan[i] + motion.pan[i] - motion.anchor[i]) * delta;
        }
      }
      motion.span = radius;
      const next = { ...base, span: radius, pan: base.pan.map((v, i) => v + motion.pan[i]) };
      const t = !track || instant ? 1 : Math.min(1, motion.elapsed / 0.85);
      if (track) {
        const weight = 1 - t * t * t * (10 + t * (6 * t - 15));
        const data = latest.current;
        const start = base.center ?? (base.focus === -1 ? data.position : data.bodies[base.focus]);
        const end = data.bodies[focus];
        next.focus = focus;
        next.pan = base.pan.map((v, i) => v * weight + motion.pan[i]);
        next.center =
          t === 1
            ? undefined
            : end.map((v, j) => v + (start[j] - v) * weight * (radius / base.span));
      } else if (base.focus === -1 && !base.center && next.pan.some((v) => v !== 0)) {
        base.center = [...latest.current.position];
        next.center = base.center;
      }
      set(next);
      if (settled && t === 1) stopZoom();
      else zoomFrame.current = requestAnimationFrame(tick);
    }
    if (instant && !pinch) tick(motion.last);
    else zoomFrame.current = requestAnimationFrame(tick);
  }
  function wheel(e) {
    if (!frame || !e.deltaY) return;
    tap.current = null;
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? size[1] : 1;
    const factor = Math.exp(Math.max(-0.65, Math.min(0.65, e.deltaY * unit * 0.003)));
    zoom(factor, 0, 0, anchorAt(e.clientX, e.clientY));
  }
  function start(e) {
    if (!state) return;
    tap.current = !pointers.current.size && e.button === 0 ? { x: e.clientX, y: e.clientY } : null;
    if (zoomFrame.current != null && !zoomMotion.current && !pointers.current.size)
      manualView((s) => s);
    (e.target.closest("button") ?? e.currentTarget).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
    show(false);
    about(false);
  }
  function move(e) {
    const touches = pointers.current,
      old = touches.get(e.pointerId);
    if (!old) return;
    if (tap.current) {
      if (Math.hypot(e.clientX - tap.current.x, e.clientY - tap.current.y) < 5) return;
      tap.current = null;
    }
    const x = e.clientX,
      y = e.clientY,
      dx = x - old[0],
      dy = y - old[1];
    touches.set(e.pointerId, [x, y]);
    if (touches.size === 2) {
      const [a, b] = Array.from(touches.entries()).find(([id]) => id !== e.pointerId)[1];
      zoom(
        Math.max(1, Math.hypot(a - old[0], b - old[1])) / Math.max(1, Math.hypot(a - x, b - y)),
        dx * 0.5,
        dy * 0.5,
        anchorAt((a + x) / 2, (b + y) / 2),
      );
      return;
    }
    if (zoomMotion.current) manualView((s) => s);
    if (e.shiftKey || e.buttons === 2)
      set((s) => ({
        ...s,
        center: s.focus === -1 && !s.center ? [...snap.position] : s.center,
        pan: [s.pan[0] + dx, s.pan[1] + dy],
      }));
    else set((s) => ({ ...s, yaw: s.yaw + dx * 0.008, tilt: s.tilt + dy * 0.008 }));
  }
  function preset(i, selected) {
    zoomTo({
      ...initial(snap, null),
      span: levels[i][1],
      selected: selected ?? null,
    });
  }
  function zoomTo(target) {
    const startPan = state.pan;
    if (state.tilt === Math.PI / 2 && !target.changeAngle) target.tilt = state.tilt;
    delete target.changeAngle;
    stopZoom();
    show(false);
    about(false);
    if (reduced || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      set(target);
      return;
    }
    const center = state.center ?? (state.focus === -1 ? snap.position : snap.bodies[state.focus]);
    const end = target.center ?? (target.focus === -1 ? snap.position : snap.bodies[target.focus]);
    const separation = Math.hypot(...center.map((v, j) => end[j] - v));
    // Pull back far enough to cross between two small, distant systems.
    const widest = Math.min(horizon, Math.max(state.span, target.span, separation));
    const out = Math.log(widest / state.span);
    const inward = Math.log(widest / target.span);
    const travel = out + inward;
    const startTime = performance.now();
    const duration = Math.min(1650, Math.max(700, 420 + 160 * travel));
    const angle = target.yaw - state.yaw;
    const turn = Math.atan2(Math.sin(angle), Math.cos(angle));
    const smooth = (t) => t * t * (3 - 2 * t);
    function tick(now) {
      const t = Math.max(0, (now - startTime) / duration);
      if (t >= 1) {
        zoomFrame.current = undefined;
        set(target);
        return;
      }
      const ease = smooth(t);
      const distance = t * travel;
      const span =
        distance < out
          ? state.span * Math.exp(out * smooth(distance / out))
          : target.span * Math.exp(inward * smooth(inward ? (travel - distance) / inward : 0));
      // Pan mostly at the widest scale so the map never sweeps across empty space.
      const a = (1 - ease) * (distance < out ? 1 : span / widest);
      const b = ease * (distance < out ? span / widest : 1);
      set({
        ...target,
        zoomTarget: levelFor(target.span),
        span,
        yaw: state.yaw + turn * ease,
        tilt: state.tilt + (target.tilt - state.tilt) * ease,
        pan: startPan.map((v, j) => v + (target.pan[j] - v) * ease),
        center: separation ? center.map((v, j) => (v * a + end[j] * b) / (a + b)) : target.center,
      });
      zoomFrame.current = requestAnimationFrame(tick);
    }
    tick(startTime);
  }
  function focus(i, centerOnBody = false) {
    const item = entries[i];
    search("");
    // Keep search results for planets in the full Solar System context.
    if (
      centerOnBody &&
      (item.type === "Planet" || item.name === "Sun" || item.name === "The Moon")
    ) {
      preset(0, i);
      return;
    }
    const parent = names.indexOf(item.parent || "Sun");
    if (item.type === "Region") {
      zoomTo({
        ...initial(snap, null),
        focus: parent,
        selected: i,
        tilt: Math.PI / 5,
        span: regions[item.name].outer * AU * 1.2,
      });
      return;
    }
    const r = systems[item.name][1];
    const span = item.center
      ? Math.min(horizon, Math.hypot(...item.center) * 1.26)
      : r
        ? Math.max(r * 1.4, i === 3 ? 28 : i < 11 ? AU * 3 : 2)
        : levels[0][1];
    zoomTo({
      ...initial(snap, null),
      focus: centerOnBody ? i : parent,
      span,
      selected: i,
    });
  }
  const normalize = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
  const term = normalize(query);
  const rank = (o) => (normalize(o.name) === term ? 0 : normalize(o.name).startsWith(term) ? 1 : 2);
  const results = entries
    .map((item, i) => ({ ...item, i }))
    .filter((o) => normalize(o.name + o.type + (o.parent || "")).includes(term))
    .sort((a, b) => rank(a) - rank(b));
  const selected = state?.selected,
    item = entries[selected],
    stats = flight.current.telemetry;
  const active = destination != null;
  const stop = () => flight.current.endFlight();
  const pos = (x, y) => ({ left: x, top: y });
  const [x, y] = frame?.ship || [0, 0];
  const angle = frame ? Math.atan2(frame.heading[1] - y, frame.heading[0] - x) : 0;
  const reduced = flight.current.settings.motion;
  function dismiss() {
    show(false);
    about(false);
  }
  const [w, h] = size;
  const following = state?.focus === -1 && !state.center && state.pan.every((v) => v === 0);
  function here() {
    if (following) {
      manualView((s) => ({ ...s, center: [...snap.position] }));
      return;
    }
    zoomTo({
      ...state,
      center: undefined,
      zoomTarget: undefined,
      focus: -1,
      selected: null,
      pan: [0, 0],
    });
  }
  return (
    <div
      className="universe-atlas"
      style={{ "--dock-top": compact && dockTop ? `${dockTop}px` : undefined }}
      id={mini ? "orbit-minimap" : "orbit-destinations"}
      ref={root}
      data-mini={mini}
      data-planets={planets}
      data-reduced={reduced}
      aria-label={mini ? "Minimap" : "Universe map"}
      role="region"
    >
      {mini ? (
        <MiniMap flight={flight} destination={destination} Globe={Globe} expand={expand} />
      ) : (
        <canvas
          ref={canvas}
          onClick={() => {
            if (!tap.current || selected == null) return;
            manualView((s) => ({ ...s, selected: null }));
          }}
          onPointerDown={start}
          onPointerMove={move}
          onLostPointerCapture={(e) => pointers.current.delete(e.pointerId)}
          onContextMenu={(e) => e.preventDefault()}
          onWheel={wheel}
        />
      )}
      {frame && (
        <>
          <div
            className="chart-field ua-field"
            onWheel={wheel}
            onPointerDown={start}
            onPointerMove={move}
            onLostPointerCapture={(e) => pointers.current.delete(e.pointerId)}
          >
            {active && (
              <svg width={w} height={h}>
                <polyline
                  points={frame.route.join(" ")}
                  stroke="#71e6ff"
                  strokeDasharray="5 5"
                  strokeWidth="1.6"
                  fill="none"
                />
              </svg>
            )}
            {frame.items.map(({ i, x, y, diameter, name, label, model }) => (
              <button
                key={name}
                aria-label={name}
                aria-pressed={i === selected}
                data-model={planets && model}
                style={{ ...pos(x, y), "--size": diameter + "px" }}
                onClick={(e) => {
                  if (e.detail && !tap.current) return;
                  show(false);
                  about(false);
                  manualView((s) => ({
                    ...s,
                    selected: i,
                  }));
                }}
                onDoubleClick={() => focus(i)}
              >
                {!(planets && model) && <Globe i={i} />}
                {label && (
                  <span
                    style={{
                      top: "50%",
                      left: "50%",
                      transform:
                        "translate(calc(-50% + " +
                        label[0] +
                        "px),calc(-50% + " +
                        label[1] +
                        "px))",
                    }}
                  >
                    {name}
                  </span>
                )}
              </button>
            ))}
            <div className="ua-ship" style={pos(x, y)} aria-label="Your position">
              {Math.hypot(...snap.velocity) > 0.08 && (
                <svg
                  role="img"
                  aria-label="Flight direction"
                  style={{ transform: "rotate(" + angle + "rad)" }}
                  width="32"
                  height="20"
                >
                  <path d="M30 10 15 3l4 7-4 7Z" fill="#8af8ff" />
                </svg>
              )}
            </div>
          </div>
          <header className="ua-top">
            <select
              className="ua-region"
              aria-label="Map region"
              value={activeLevel}
              onChange={(e) => {
                preset(Number(e.target.value));
                e.target.blur();
              }}
            >
              {levels.map(([name], i) => (
                <option key={name} value={i}>
                  {name}
                </option>
              ))}
            </select>
            <div className="ua-clock" role="group" aria-label="Simulation time">
              <select
                aria-label="Orbit time scale"
                value={speed}
                onChange={(event) => {
                  clock.current.speed = Number(event.target.value);
                  setSpeed(clock.current.speed);
                  event.target.blur();
                }}
              >
                {[0, 1, 60, 600, 3600, 86400].map((rate) => (
                  <option key={rate} value={rate}>
                    {rate === 0
                      ? "Paused"
                      : rate === 1
                        ? "Real time"
                        : rate === 86400
                          ? "1 day/s"
                          : rate + "×"}
                  </option>
                ))}
              </select>
              <button
                onClick={() => {
                  clock.current.sync = true;
                  clock.current.speed = 1;
                  setSpeed(1);
                  change("clock", 1);
                }}
              >
                Now
              </button>
            </div>
            <div className="ua-search">
              <Icon id="search" />
              <input
                aria-label="Search universe"
                placeholder="Search universe"
                value={query}
                onChange={(e) => {
                  search(e.target.value);
                  show(true);
                }}
                onFocus={() => {
                  show(true);
                  about(false);
                }}
                onClick={() => show(true)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.stopPropagation();
                    show(false);
                    e.target.blur();
                  }
                  if (e.key === "Enter" && results.length) {
                    focus(results[0].i, true);
                    e.target.blur();
                  }
                }}
              />
              {open ? (
                <Control
                  id="close"
                  label="Clear search"
                  action={() => {
                    search("");
                    show(false);
                  }}
                />
              ) : null}
              {open && (
                <div className="ua-results">
                  <small>
                    {results.length ? "Destinations" : "No matches. Try a name or object type."}
                  </small>
                  {results.map((o) => (
                    <button key={o.name} onClick={() => focus(o.i, true)}>
                      <Globe i={o.i} />
                      <b>{o.name}</b>
                      <span>{o.type}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="ua-actions" role="group" aria-label="Map actions">
              <Control id="close" label="Close" action={close} />
            </div>
          </header>
          <button
            className="ua-icon ua-about"
            title="About this map"
            aria-label="About this map"
            aria-expanded={info}
            onClick={() => {
              show(false);
              about(!info);
            }}
          >
            <Icon id="info" />
          </button>
          {info && (
            <div className="ua-info flight-prefs">
              <FlightPanelHeader
                title="Map guide"
                closeLabel="Close map guide"
                close={() => about(false)}
              />
              <div className="pref-body flight-guide">
                <h2>Navigation</h2>
                <p>
                  The Solar System shows rotating 3D planets. Pause or speed up time to watch their
                  orbits. Now returns to the current UTC time.
                </p>
                <p>
                  Drag to orbit. Shift-drag or use two fingers to pan. Select an object, then
                  scroll, pinch or use the zoom buttons to move toward it. Double-click an object to
                  frame its orbit.
                </p>
                <h2>Scale and distance</h2>
                <p>
                  Distances use one linear scale. Top-down view shows orbital spacing without camera
                  tilt. Small markers stay visible until you zoom close enough to see the bodies at
                  their measured size. Objects without size data have illustrative close-ups. The
                  eight planets follow approximate JPL orbits.
                </p>
                <p>
                  1 AU ≈ 149.6 million km · 1 ly ≈ 63,241 AU. kly, Mly and Gly mean thousands,
                  millions and billions of light-years.
                </p>
                <h2>Travel</h2>
                <p>
                  Flight speeds are simulated. Hold Shift to boost. Auto selects a drive for longer
                  journeys. Move manually to disengage.
                </p>
                <a href="/planets/atlas-sources.txt" target="_blank" rel="noreferrer">
                  Data &amp; credits ↗
                </a>
              </div>
            </div>
          )}

          <nav aria-label="Map scale" className="ua-levels">
            {levels.map(([label], i) => (
              <button key={label} onClick={() => preset(i)} aria-pressed={i === activeLevel}>
                {label}
              </button>
            ))}
          </nav>
          <div className="ua-tools" role="group" aria-label="Map navigation">
            <button
              className="ua-icon ua-locate"
              title={following ? "Following you · Click to stop" : "Center on me"}
              aria-label="Center on me"
              aria-pressed={following}
              onClick={here}
            >
              <Icon id="locate" />
            </button>
            <div className="ua-view-controls">
              <button
                className="ua-icon"
                title="Top-down view"
                aria-label="Top-down view"
                aria-pressed={state.tilt === Math.PI / 2}
                onClick={() => {
                  const tilt = state.tilt === Math.PI / 2 ? 0.94 : Math.PI / 2;
                  zoomTo({
                    ...state,
                    span: zoomMotion.current?.goal ?? state.span,
                    center: state.focus === -1 ? state.center : undefined,
                    zoomTarget: undefined,
                    pan: [0, 0],
                    tilt,
                    changeAngle: true,
                  });
                }}
              >
                <Icon id="layers" />
              </button>
              <Control
                label="Reset view"
                id="reset"
                action={() => zoomTo({ ...initial(snap, destination), changeAngle: true })}
              />
              <Control label="Zoom in" id="plus" action={() => zoom(0.4)} />
              <Control label="Zoom out" id="mini" action={() => zoom(2.5)} />
            </div>
          </div>

          <div className="ua-scale">
            <div>
              <span>Universe</span>　/　{levels[layer][0]}
              {state.focus !== 10 ? "　/　" + (names[state.focus] || "You") : ""}
            </div>
            <small>
              {formatDistance(state.span * kmPerUnit)} radius ·{" "}
              {layer >= 3 ? "Illustrative" : "True scale"}
            </small>
            <time>
              {new Date(epoch + snap.time * 60000).toISOString().slice(0, 16).replace("T", " ")} UTC
            </time>
          </div>
          <div className="ua-legend">
            <i />
            You
          </div>
          <div className="ua-dock" ref={dock}>
            {active && (
              <div className="ua-active">
                <span>
                  Flying to {names[destination]} · {formatETA(stats?.eta)}
                </span>
                <button onClick={stop}>Cancel autopilot</button>
              </div>
            )}
            {item ? (
              <div
                className="ua-selection"
                data-drive={drive}
                role="group"
                aria-label="Destination and travel"
              >
                <div className="ua-card">
                  <Globe i={selected} />
                  <div className="ua-target" aria-live="polite">
                    <small>Selected · {item.type}</small>
                    <button
                      aria-label="Frame destination"
                      title="Frame destination"
                      onClick={() => focus(selected)}
                    >
                      {item.name}
                    </button>
                    <span>{formatDistance(snap.ranges[selected])} away</span>
                  </div>
                </div>
                <label className="ua-drive">
                  Drive
                  <select
                    aria-label="Travel drive"
                    value={drive}
                    onChange={(e) => {
                      selectDrive(e.target.value);
                      flight.current.drive = e.target.value;
                      e.target.blur();
                    }}
                  >
                    {drives.map((d) => (
                      <option key={d}>{d}</option>
                    ))}
                  </select>
                </label>
                <button
                  className="ua-fly"
                  onClick={() => (destination === selected ? close() : navigate(selected, true))}
                >
                  {destination === selected ? "View flight" : "Jump"}
                </button>
              </div>
            ) : (
              <button className="ua-return" onClick={close}>
                {flight.current.ride ? "Back to ship" : "Back to astronaut"}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
