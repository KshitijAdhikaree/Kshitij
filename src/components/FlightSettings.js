import { useEffect, useState } from "react";

import { gamepad } from "./flightController";

export const defaults = {
  touchMode: "Auto",
  stickSensitivity: 1,
  deadZone: 14,
  stickSize: 88,
  stickOpacity: 78,
  controller: true,
  vibration: true,
  speed: 1,
  drift: false,
  sensitivity: 1,
  invertX: false,
  invertY: false,
  braking: true,
  shake: 0,
  quality: "High",
  stars: "Subtle",
  textures: "2K",
  bloom: false,
  flare: false,
  blur: false,
  fov: 0,
  cap: 0,
  labels: false,
  paths: false,
  units: "Auto",
  clock: 60,
  scale: "Explorer",
  gravity: false,
  constellations: false,
  volume: 0,
  music: 35,
  jets: 55,
  breathing: 25,
  engines: 45,
  clicks: 40,
  remember: true,
  resume: false,
  motion: false,
  fps: false,
};

const sections = [
  [
    "Controls",
    "M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-6 2v4",
    [
      ["speed", "Flight speed", ["Slow", "Normal", "Fast", "Custom"]],
      ["custom", "Custom speed", 0.25, 3, 0.05, "×"],
      ["drift", "Keep drifting", "Coast when you release thrust."],
      ["sensitivity", "Camera sensitivity", 0.25, 2.5, 0.05, "×"],
      ["invertX", "Invert horizontal look"],
      ["invertY", "Invert vertical look"],
      ["braking", "Auto-braking", "Slow down near destinations."],
      ["shake", "Boost vibration", 0, 100, 1, "%"],
    ],
  ],
  [
    "Joysticks",
    "M8 6h8q4 0 5 5l1 6q-1 5-6-1H8q-5 6-6 1l1-6q1-5 5-5ZM6 11h4M8 9v4m7-1h.2M18 10h.2",
    [
      ["controller", "Physical controller", "Detect a standard gamepad automatically."],
      ["vibration", "Controller vibration", "Pulse on boost and arrival when supported."],
      ["touchMode", "Virtual joysticks", ["Auto", "Always", "Off"]],
      ["stickSize", "Joystick size", 68, 100, 2, "%"],
      ["stickOpacity", "Joystick opacity", 30, 100, 1, "%"],
      ["stickSensitivity", "Joystick sensitivity", 0.25, 2.5, 0.05, "×"],
      ["deadZone", "Stick dead zone", 0, 40, 1, "%"],
    ],
  ],
  [
    "Graphics",
    "M3 4h18v13H3zM8 21h8m-4-4v4M6 13l4-4 3 3 2-2 3 3",
    [
      ["quality", "Graphics quality", ["Low", "Medium", "High", "Ultra"]],
      ["textures", "Planet textures", ["1K", "2K", "4K"]],
      ["stars", "Star density", ["Minimal", "Subtle", "Dense"]],
      ["bloom", "Bloom & glow"],
      ["flare", "Sun lens flare"],
      ["blur", "Motion blur"],
      ["fov", "Field of view", 60, 110, 1, "°"],
      ["cap", "Frame limit", [30, 60, 120, 0]],
    ],
  ],
  [
    "Simulation",
    "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M7 11C-8 23 14 15 20 9Q25 3 16 7",
    [
      ["labels", "Planet labels"],
      ["paths", "Orbit paths"],
      ["units", "Distance units", ["Auto", "km", "AU", "ly"]],
      ["clock", "Time scale", [0, 1, 60, 600, 3600]],
      ["scale", "Planet scale", ["Explorer", "Realistic"]],
      ["gravity", "Gravity", "Simulated attraction near each body."],
      ["constellations", "Constellations"],
    ],
  ],
  [
    "Audio",
    "M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14",
    [
      ["volume", "Master volume"],
      ["music", "Ambient music"],
      ["jets", "Thrusters"],
      ["breathing", "Suit breathing"],
      ["engines", "Vehicle engines"],
      ["clicks", "Interface sounds"],
    ].map(([id, label]) => [id, label, 0, 100, 1, "%"]),
  ],
  [
    "General",
    "M4 5h16v14H4zM4 9h16M9 9v10",
    [
      ["remember", "Remember preferences", "Save settings in this browser."],
      ["resume", "Resume exploration", "Restore position, vehicle and suit on return."],
      ["fullscreen", "Fullscreen"],
      ["motion", "Reduced motion"],
      ["fps", "Show FPS"],
    ],
  ],
];

function PadStatus({ enabled }) {
  const [status, setStatus] = useState("");
  useEffect(() => {
    if (!enabled) return;
    const sync = () => {
      const p = gamepad();
      setStatus(
        p
          ? p.id
          : !navigator.getGamepads
            ? "Gamepad input unavailable"
            : "Press a button on your controller to connect.",
      );
    };
    sync();
    const timer = setInterval(sync, 600);
    return () => clearInterval(timer);
  }, [enabled]);
  return (
    <div className="pad-status" role="status" data-connected={enabled && !!gamepad()}>
      <i />
      {enabled ? status : "Controller input off"}
    </div>
  );
}
const settingsKey = "orbit.settings.v1";
const tripKey = "orbit.trip.v1";
export function storage(key, value) {
  try {
    const id = key === "trip" ? tripKey : settingsKey;
    if (value === undefined) return JSON.parse(localStorage.getItem(id));
    if (value === null) localStorage.removeItem(id);
    else localStorage.setItem(id, JSON.stringify(value));
  } catch {
    return null;
  }
}

export function loadSettings() {
  const saved = storage("settings");
  const result = { ...defaults };
  for (const [, , entries] of sections) {
    for (const [id, , type, max] of entries) {
      if (!(id in defaults)) continue;
      const value = saved?.[id];
      if (
        Array.isArray(type)
          ? type.includes(value)
          : typeof type === "number"
            ? Number.isFinite(value) && value >= type && value <= max
            : typeof value === "boolean"
      )
        result[id] = value;
    }
  }
  if (Number.isFinite(saved?.speed) && saved.speed >= 0.25 && saved.speed <= 3)
    result.speed = saved.speed;
  return result;
}

const speeds = [0.5, 1, 2];
function caption(id, value) {
  if (id === "clock") return value === 0 ? "Paused" : value === 1 ? "Real time" : value + "×";
  if (id === "cap") return value ? value + " FPS" : "Unlimited";
  return value;
}

export default function FlightSettings({ settings: s, change, reset, host }) {
  const [open, setOpen] = useState("Controls");
  const [custom, setCustom] = useState(!speeds.includes(s.speed));
  const [full, setFull] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const sync = () => setFull(Boolean(document.fullscreenElement));
    sync();
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await host.current.parentElement.requestFullscreen();
    } catch {
      setNotice("Fullscreen is unavailable in this browser.");
    }
  }
  function row([id, label, type, max, step, suffix]) {
    if (id === "custom" && !custom) return null;
    const key = id === "custom" ? "speed" : id;
    const value =
      id === "fullscreen"
        ? full
        : id === "speed"
          ? type[custom ? 3 : speeds.indexOf(s.speed)]
          : id === "fov" && !s.fov
            ? host.current.clientWidth < host.current.clientHeight
              ? 83
              : 60
            : s[key];
    const slide = typeof type === "number";
    const options = Array.isArray(type);
    const locked =
      (id === "vibration" && !s.controller) ||
      (["stickSize", "stickOpacity"].includes(id) && s.touchMode === "Off") ||
      (id === "resume" && !s.remember) ||
      (["shake", "blur"].includes(id) &&
        (s.motion || matchMedia("(prefers-reduced-motion: reduce)").matches));
    return (
      <label key={id} className={"pref-row" + (slide ? " pref-slider" : "")}>
        <span>
          {label}
          {typeof type === "string" && <small>{type}</small>}
        </span>
        {options ? (
          <select
            aria-label={label}
            value={value}
            onChange={(event) => {
              const i = event.target.selectedIndex;
              if (id === "speed") {
                setCustom(i === 3);
                if (i !== 3) change(id, speeds[i]);
              } else change(id, type[i]);
            }}
          >
            {type.map((option) => (
              <option key={option} value={option}>
                {caption(id, option)}
              </option>
            ))}
          </select>
        ) : slide ? (
          <>
            <output>
              {value}
              {suffix}
            </output>
            <input
              type="range"
              aria-label={label}
              min={type}
              max={max}
              step={step}
              disabled={locked}
              value={value}
              style={{ "--progress": ((value - type) / (max - type)) * 100 + "%" }}
              onChange={(e) => change(key, Number(e.target.value))}
            />
          </>
        ) : (
          <input
            type="checkbox"
            role="switch"
            aria-label={label}
            checked={value}
            disabled={locked}
            onChange={id === "fullscreen" ? fullscreen : (e) => change(id, e.target.checked)}
          />
        )}
      </label>
    );
  }
  return (
    <div className="flight-prefs">
      <h1>Settings</h1>
      {sections.map(([name, icon, rows]) => (
        <section key={name} className="pref-group">
          <button
            aria-expanded={open === name}
            aria-controls={"prefs-" + name}
            onClick={(e) => {
              setOpen(open === name ? "" : name);
              requestAnimationFrame(() =>
                e.target.closest(".pref-group")?.scrollIntoView({ block: "nearest" }),
              );
            }}
          >
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d={icon} />
            </svg>
            {name}
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <path d="M3 6l5 5 5-5" />
            </svg>
          </button>
          <div hidden={open !== name} id={"prefs-" + name}>
            {open === name && name === "Joysticks" && <PadStatus enabled={s.controller} />}
            {open === name && rows.map(row)}
            {name === "Joysticks" && (
              <small>
                Auto shows the sticks on touchscreens. Camera sensitivity and axis inversion are
                under Controls.
              </small>
            )}
            {name === "Audio" && !s.volume && <small>Raise master volume to hear the mix.</small>}
            {name === "Graphics" && s.textures === "4K" && (
              <small>Uranus and Neptune use their highest available maps at 2K.</small>
            )}
            {name === "General" && notice && <small role="status">{notice}</small>}
          </div>
        </section>
      ))}
      <button
        className="pref-reset"
        onClick={() => {
          reset();
          if (document.fullscreenElement === host.current.parentElement) fullscreen();
          setCustom(false);
          setNotice("");
        }}
      >
        Reset to defaults
      </button>
    </div>
  );
}
