import FlightPanelHeader from "./FlightPanelHeader";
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
  clock: 1,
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

const sections = {
  General: [
    ["volume", "Master volume", 0, 100, 1, "%"],
    ["sensitivity", "Camera sensitivity", 0.25, 2.5, 0.05, "×"],
    ["speed", "Flight speed", ["Slow", "Normal", "Fast", "Custom"]],
    ["custom", "Custom speed", 0.25, 3, 0.05, "×"],
    ["quality", "Graphics quality", ["Low", "Medium", "High", "Ultra"]],
    ["fullscreen", "Fullscreen"],
    ["motion", "Reduced motion"],
    ["resume", "Resume exploration", "Return to your last position and vehicle."],
  ],
  Flight: [
    ["braking", "Auto-braking", "Slow down near destinations."],
    ["drift", "Keep drifting", "Coast when you release thrust."],
    ["invertY", "Invert vertical look"],
    ["invertX", "Invert horizontal look"],
  ],
  Explore: [
    ["labels", "Planet labels"],
    ["paths", "Orbit paths"],
    ["constellations", "Constellations"],
    ["units", "Distance units", ["Auto", "km", "AU", "ly"]],
    ["clock", "Time scale", [0, 1, 60, 600, 3600]],
    ["scale", "Planet scale", ["Explorer", "Realistic"]],
    ["gravity", "Gravity", "Black holes always exert a pull."],
  ],
};
const joysticks = [
  ["touchMode", "Virtual joysticks", ["Auto", "Always", "Off"]],
  ["stickSize", "Joystick size", 68, 100, 2, "%"],
  ["stickOpacity", "Joystick opacity", 30, 100, 1, "%"],
  ["stickSensitivity", "Joystick sensitivity", 0.25, 2.5, 0.05, "×"],
  ["deadZone", "Stick dead zone", 0, 40, 1, "%"],
  ["controller", "Physical controller"],
  ["vibration", "Controller vibration"],
];

export function textureQuality(quality) {
  return { Low: "1K", Medium: "2K", High: "2K", Ultra: "4K" }[quality];
}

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
  for (const entries of [...Object.values(sections), joysticks]) {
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
  result.textures = textureQuality(result.quality);
  return result;
}

const speeds = [0.5, 1, 2];
function caption(id, value) {
  if (id === "clock") return value === 0 ? "Paused" : value === 1 ? "Real time" : value + "×";
  return value;
}

export default function FlightSettings({ settings: s, change, reset, host, close }) {
  const [open, setOpen] = useState("General");
  const [sticks, setSticks] = useState(false);
  const [confirm, setConfirm] = useState(false);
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
          : s[key];
    const slide = typeof type === "number";
    const options = Array.isArray(type);
    const locked =
      (id === "vibration" && !s.controller) ||
      (["stickSize", "stickOpacity"].includes(id) && s.touchMode === "Off") ||
      (id === "motion" && matchMedia("(prefers-reduced-motion: reduce)").matches);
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
            checked={value || (id === "motion" && locked)}
            disabled={locked}
            onChange={id === "fullscreen" ? fullscreen : (e) => change(id, e.target.checked)}
          />
        )}
      </label>
    );
  }
  return (
    <div className="flight-prefs">
      <FlightPanelHeader
        title="Settings"
        close={close}
        sections={Object.keys(sections)}
        active={open}
        select={(name) => {
          setOpen(name);
          setConfirm(false);
        }}
      />
      <div className="pref-body" key={open}>
        {sections[open].map(row)}
        {open === "General" && notice && <small role="status">{notice}</small>}
        {open === "Flight" && (
          <>
            <button
              className="pref-pad"
              aria-expanded={sticks}
              onClick={(e) => {
                const button = e.currentTarget;
                setSticks(!sticks);
                if (!sticks) requestAnimationFrame(() => button.scrollIntoView({ block: "start" }));
              }}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M8 6h8q4 0 5 5l1 6q-1 5-6-1H8q-5 6-6 1l1-6q1-5 5-5ZM6 11h4M8 9v4m7-1h.2M18 10h.2" />
              </svg>
              Joysticks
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
            {sticks && (
              <>
                <PadStatus enabled={s.controller} />
                {joysticks.map(row)}
              </>
            )}
          </>
        )}
      </div>
      <footer>
        {confirm ? (
          <>
            <span>Reset all settings{s.resume ? " and saved trip" : ""}?</span>
            <button onClick={() => setConfirm(false)}>Cancel</button>
            <button
              className="pref-confirm"
              onClick={() => {
                reset();
                if (document.fullscreenElement === host.current.parentElement) fullscreen();
                setCustom(false);
                setNotice("");
                setConfirm(false);
              }}
            >
              Reset
            </button>
          </>
        ) : (
          <button onClick={() => setConfirm(true)}>Reset to defaults</button>
        )}
      </footer>
    </div>
  );
}
