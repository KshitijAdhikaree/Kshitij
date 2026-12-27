import { useEffect, useRef, useState } from "react";
import { entries, drives, AU, horizon, names, kmPerUnit } from "./universeCatalog";
import { formatDistance, formatETA } from "./spaceDistance";
import { levels, levelFor, paint, projection } from "./atlasProjection";
import { systems } from "./orbits";

const paths = {
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6",
  close: "M6 6l12 12M6 18L18 6",
  mini: "M5 12h14",
  expand: "M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5",
  plus: "M5 12h14M12 5v14",
  locate:
    "M12 2v4m0 12v4M2 12h4m12 0h4M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  reset: "M4 11a8 8 0 1 1 2 6M4 5v6h6",
  go: "M4 12h16m-6-6 6 6-6 6",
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
function Globe({ i }) {
  const { file, color, type } = entries[i];
  return (
    <i
      className="ua-globe"
      data-kind={type}
      style={{
        "--tone": color,
        backgroundImage: file ? "url(/planets/1k_" + file + ".webp)" : undefined,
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
    tilt: 0.94,
    span: levels[layer < 0 ? 6 : layer][1],
    pan: [0, 0],
    focus: 10,
    selected: destination ?? levels[layer < 0 ? 6 : layer][2],
  };
}
export default function AstronomicalMap({ flight, destination, navigate, close }) {
  const root = useRef(),
    canvas = useRef(),
    pointers = useRef(new Map()),
    stars = useRef([]);
  const [snap, setSnap] = useState(null),
    [state, set] = useState(null),
    [query, search] = useState(""),
    [open, show] = useState(false),
    [mini, minimize] = useState(false),
    [info, about] = useState(false);
  const [size, resize] = useState([1, 1]);
  const [drive, selectDrive] = useState(flight.current.drive || "Auto");
  useEffect(() => {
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
    const timer = setInterval(refresh, 200);
    return () => {
      observer.disconnect();
      clearInterval(timer);
    };
  }, [flight, destination]);
  useEffect(() => {
    const view = flight.current;
    view.fullMap = !mini;
    const controls = [...root.current.parentElement.children].filter(
      (el) => el !== root.current && el.matches("a,canvas,nav,.orbit-tools,.orbit-utilities"),
    );
    if (!mini) controls.forEach((el) => (el.inert = true));
    return () => {
      view.fullMap = false;
      controls.forEach((el) => (el.inert = false));
    };
  }, [flight, mini]);
  const layer = levelFor(state?.span || 1);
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
  const frame = state && snap ? projection(snap, { ...state, destination }, ...size) : null;
  useEffect(() => {
    if (frame) paint(canvas.current, frame, state, snap, stars.current);
  }, [frame, state, snap]);
  function zoom(factor) {
    set((s) => ({ ...s, span: Math.max(0.6, Math.min(horizon, s.span * factor)) }));
  }
  function start(e) {
    if (!state) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
    show(false);
    about(false);
  }
  function move(e) {
    const touches = pointers.current,
      old = touches.get(e.pointerId);
    if (!old) return;
    const x = e.clientX,
      y = e.clientY,
      dx = x - old[0],
      dy = y - old[1];
    touches.set(e.pointerId, [x, y]);
    if (touches.size === 2) {
      const [a, b] = Array.from(touches.entries()).find(([id]) => id !== e.pointerId)[1];
      zoom(Math.max(1, Math.hypot(a - old[0], b - old[1])) / Math.max(1, Math.hypot(a - x, b - y)));
      set((s) => ({ ...s, pan: [s.pan[0] + dx * 0.5, s.pan[1] + dy * 0.5] }));
    } else if (e.shiftKey || e.buttons === 2)
      set((s) => ({ ...s, pan: [s.pan[0] + dx, s.pan[1] + dy] }));
    else set((s) => ({ ...s, yaw: s.yaw + dx * 0.008, tilt: s.tilt + dy * 0.008 }));
  }
  function preset(i) {
    set({ ...initial({ position: [0, 0, 0] }, null), span: levels[i][1], selected: levels[i][2] });
    show(false);
    about(false);
  }
  function focus(i) {
    const item = entries[i];
    const parent = names.indexOf(item.parent || "Sun");
    const r = systems[item.name][1];
    const span = item.center
      ? Math.min(horizon, Math.hypot(...item.center) * 1.26)
      : r
        ? Math.max(r * 1.4, i === 3 ? 28 : i < 11 ? AU * 3 : 2)
        : 35 * AU;
    set({ ...initial(snap, null), focus: parent, span, selected: i });
    search("");
    show(false);
    about(false);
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
  const [w, h] = size;
  const here = () => set((s) => ({ ...s, focus: -1, pan: [0, 0] }));
  return (
    <div
      className="universe-atlas"
      id="orbit-destinations"
      ref={root}
      data-mini={mini}
      data-reduced={reduced}
      aria-label="Universe map"
      role="region"
    >
      <canvas
        ref={canvas}
        onPointerDown={start}
        onPointerMove={move}
        onLostPointerCapture={(e) => pointers.current.delete(e.pointerId)}
        onContextMenu={(e) => e.preventDefault()}
        onWheel={(e) => frame && zoom(Math.exp(Math.max(-1, Math.min(1, e.deltaY * 0.004))))}
      />
      {frame && (
        <>
          <div className="chart-field ua-field">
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
            {frame.items.map(({ i, x, y, diameter, name, label }) => (
              <button
                key={name}
                aria-label={name}
                aria-pressed={i === selected}
                style={{ ...pos(x, y), "--size": diameter + "px" }}
                onClick={() => {
                  show(false);
                  about(false);
                  set({ ...state, selected: i });
                }}
                onDoubleClick={() => focus(i)}
              >
                <Globe i={i} />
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
          {mini ? (
            <div className="ua-mini">
              <Control id="expand" label="Expand map" action={() => minimize(false)} />
              <Control id="close" label="Close" action={close} />
            </div>
          ) : (
            <>
              <header className="ua-top">
                <div className="ua-brand">
                  <svg
                    viewBox="0 0 40 40"
                    width="38"
                    height="38"
                    stroke="currentColor"
                    fill="none"
                    strokeWidth="1.6"
                  >
                    <circle cx="20" cy="20" r="13" />
                    <ellipse cx="20" cy="20" rx="21" ry="6" transform="rotate(-32 20 20)" />
                    <circle cx="13" cy="15" r="2" fill="currentColor" />
                  </svg>
                  Universe map
                </div>
                <div className="ua-search">
                  <Icon id="search" />
                  <input
                    aria-label="Search universe"
                    placeholder="Search planets, stars, galaxies…"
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
                        focus(results[0].i);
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
                  ) : (
                    <kbd>M</kbd>
                  )}
                  {open && (
                    <div className="ua-results">
                      <small>{results.length} destinations</small>
                      {results.map((o) => (
                        <button key={o.name} onClick={() => focus(o.i)}>
                          <Globe i={o.i} />
                          <b>{o.name}</b>
                          <span>{o.type}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="ua-actions">
                  <Control
                    id="info"
                    label="About this map"
                    action={() => {
                      show(false);
                      about(!info);
                    }}
                  />
                  <Control id="mini" label="Minimize map" action={() => minimize(true)} />
                  <Control id="close" label="Close" action={close} />
                </div>
              </header>
              {info && (
                <div className="ua-info">
                  <strong>Reading the map</strong>
                  <p>
                    Drag to orbit. Shift-drag or use two fingers to pan. Scroll or pinch to zoom.
                    Double-click an object to frame its orbit.
                  </p>
                  <p>
                    Distances use approximate catalog positions and simplified orbits. Radial
                    spacing is compressed and symbols enlarged. Belts, galaxy arms, the cosmic web
                    and the horizon are illustrations.
                  </p>
                  <p>
                    1 AU ≈ 149.6 million km · 1 ly ≈ 63,241 AU. kly, Mly and Gly mean thousands,
                    millions and billions of light-years.
                  </p>
                  <p>
                    Flight speeds are simulated. Hold Shift to boost. Auto selects a drive for
                    longer journeys. Move manually to disengage.
                  </p>
                  <a href="/planets/atlas-sources.txt" target="_blank" rel="noreferrer">
                    Data &amp; credits ↗
                  </a>
                </div>
              )}
              <nav aria-label="Map scale" className="ua-levels">
                {levels.map(([label], i) => (
                  <button key={label} onClick={() => preset(i)} aria-pressed={i === layer}>
                    <i />
                    {label}
                  </button>
                ))}
              </nav>
              <div className="ua-tools">
                <Control label="Center on me" id="locate" action={here} />
                <Control
                  label="Reset view"
                  id="reset"
                  action={() => set(initial(snap, destination))}
                />
                <Control label="Zoom in" id="plus" action={() => zoom(0.4)} />
                <Control label="Zoom out" id="mini" action={() => zoom(2.5)} />
              </div>
              <div className="ua-scale">
                <select
                  aria-label="Map region"
                  value={layer}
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
                <div>
                  <span>Universe</span>　/　{levels[layer][0]}
                  {state.focus !== 10 ? "　/　" + (names[state.focus] || "You") : ""}
                </div>
                <small>
                  {formatDistance(state.span * kmPerUnit)} radius ·{" "}
                  {layer >= 3 ? "Illustrative" : "Compressed scale"}
                </small>
              </div>
              <div className="ua-legend">
                <i />
                You <span /> Selected
              </div>
              {active && (
                <div className="ua-active">
                  <span>
                    Flying to {names[destination]} · {formatETA(stats?.eta)}
                  </span>
                  <button onClick={stop}>Cancel autopilot</button>
                </div>
              )}
              <div className="ua-card">
                <Globe i={selected} />
                <div className="ua-target">
                  <small>{item.type}</small>
                  <button
                    aria-label="Frame destination"
                    title="Frame destination"
                    onClick={() => focus(selected)}
                  >
                    {item.name}
                  </button>
                  <span>{formatDistance(snap.ranges[selected])} away</span>
                </div>
                <label>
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
                  onClick={() => (destination === selected ? close() : navigate(selected))}
                >
                  {destination === selected ? "View flight" : "Fly here"}
                  <Icon id="go" />
                </button>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
