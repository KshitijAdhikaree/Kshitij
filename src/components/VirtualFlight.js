import { useEffect, useRef, useState } from "react";

const controls = [
  [
    "move",
    "Flight joystick",
    "M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3",
  ],
  ["down", "Descend", "M6 9l6 6 6-6"],
  ["boost", "Boost", "M5 13l7-7 7 7M5 19l7-7 7 7"],
  ["up", "Ascend", "M6 15l6-6 6 6"],
  ["look", "Camera joystick", "M2 12Q12-3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0"],
];
export default function VirtualFlight({ flight, settings }) {
  const [coarse, setCoarse] = useState(false);
  const root = useRef(null);
  const input = useRef({});
  const visible = settings.touchMode === "Always" || (settings.touchMode === "Auto" && coarse);
  useEffect(() => {
    const query = matchMedia("(any-pointer: coarse)");
    const sync = () => setCoarse(query.matches || navigator.maxTouchPoints > 0);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    if (!visible) return;
    const view = flight.current;
    view.touch = input.current;
    function clear() {
      for (const button of root.current?.querySelectorAll("[data-held]") || []) release(button);
    }
    window.addEventListener("blur", clear);
    document.addEventListener("visibilitychange", clear);
    return () => {
      clear();
      input.current = {};
      delete view.touch;
      window.removeEventListener("blur", clear);
      document.removeEventListener("visibilitychange", clear);
    };
  }, [flight, visible]);
  function release(button) {
    delete input.current[button.dataset.action];
    delete button.dataset.held;
    button.style.removeProperty("--dx");
    button.style.removeProperty("--dy");
  }
  function update(e) {
    const b = e.currentTarget;
    if (b.dataset.held !== String(e.pointerId)) return;
    const id = b.dataset.action;
    if (id !== "move" && id !== "look") {
      input.current[id] = true;
      return;
    }
    const rect = b.getBoundingClientRect(),
      limit = rect.width * 0.32;
    const x = e.clientX - rect.left - rect.width / 2,
      y = e.clientY - rect.top - rect.height / 2;
    const r = Math.max(limit, Math.hypot(x, y));
    input.current[id] = [x / r, y / r];
    b.style.setProperty("--dx", (x / r) * limit + "px");
    b.style.setProperty("--dy", (y / r) * limit + "px");
  }
  function end(e) {
    if (e.currentTarget.dataset.held === String(e.pointerId)) release(e.currentTarget);
  }
  if (!visible) return null;
  return (
    <div
      ref={root}
      className="flight-pads"
      role="group"
      aria-label="Virtual flight controls"
      style={{
        "--pad-size": settings.stickSize / 100,
        "--pad-opacity": settings.stickOpacity / 100,
      }}
    >
      {controls.map(([id, label, path]) => (
        <button
          key={id}
          type="button"
          data-action={id}
          title={label}
          aria-label={label}
          className={id === "move" || id === "look" ? "flight-stick" : "flight-throttle"}
          onPointerDown={(e) => {
            const b = e.currentTarget;
            if (e.button !== 0 || b.dataset.held) return;
            e.preventDefault();
            b.setPointerCapture(e.pointerId);
            b.dataset.held = String(e.pointerId);
            update(e);
          }}
          onPointerMove={update}
          onPointerUp={end}
          onLostPointerCapture={end}
          onPointerCancel={end}
          onContextMenu={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if ([" ", "Enter"].includes(e.key) && !e.repeat && id !== "move" && id !== "look") {
              e.currentTarget.dataset.held = "keyboard";
              input.current[id] = true;
            }
          }}
          onKeyUp={(e) => {
            if (e.currentTarget.dataset.held === "keyboard") release(e.currentTarget);
          }}
          onBlur={(e) => {
            if (e.currentTarget.dataset.held === "keyboard") release(e.currentTarget);
          }}
        >
          <span>
            <svg
              viewBox="0 0 24 24"
              width="21"
              height="21"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d={path} />
            </svg>
          </span>
        </button>
      ))}
    </div>
  );
}
