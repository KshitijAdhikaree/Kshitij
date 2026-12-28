import { useState } from "react";
import FlightPanelHeader from "./FlightPanelHeader";
import { gamepad } from "./flightController";

const controls = {
  Keyboard: [
    ["Fly", "W", "A", "S", "D"],
    ["Descend / rise", "Q", "E"],
    ["Boost", "Hold Shift"],
    ["Look around", "Drag or arrows"],
    ["Zoom", "Scroll wheel"],
    ["Switch camera", "C"],
    ["Destinations", "N"],
    ["Universe map", "M"],
    ["Close panel", "Esc"],
  ],
  Touch: [
    ["Fly", "Left stick"],
    ["Look around", "Right stick"],
    ["Descend / rise", "Hold ↓ or ↑"],
    ["Boost", "Hold double arrow"],
    ["Switch view", "Camera / eye icon"],
    ["Destinations", "Search icon"],
    ["Universe map", "Tap radar"],
  ],
  Controller: [
    ["Fly", "Left stick"],
    ["Look around", "Right stick"],
    ["Descend / rise", "LT", "RT"],
    ["Boost", "Hold A"],
    ["Switch camera", "Y"],
    ["Destinations", "Menu"],
    ["Universe map", "X"],
    ["Browse / select", "D-pad", "A"],
    ["Cancel autopilot / back", "B"],
  ],
};

export default function FlightHelp({ close, settings }) {
  const [device, setDevice] = useState(() =>
    settings.controller && gamepad()
      ? "Controller"
      : settings.touchMode === "Always" || matchMedia("(pointer: coarse)").matches
        ? "Touch"
        : "Keyboard",
  );
  const [guide, setGuide] = useState(false);
  return (
    <div className="flight-prefs flight-help">
      <FlightPanelHeader
        title="Help"
        close={close}
        sections={Object.keys(controls)}
        active={guide ? null : device}
        select={(name) => {
          setDevice(name);
          setGuide(false);
        }}
      />
      <div className="pref-body" key={guide ? "guide" : device}>
        {guide ? (
          <div className="flight-guide">
            <h2>Autopilot</h2>
            <p>
              Choose a destination to fly there. You can look around during the trip. Move manually
              to take over.
            </p>
            <h2>Spacewalk</h2>
            <p>
              Tap to make small adjustments, or hold to build speed. Boost for extra thrust.
              Auto-braking slows you near objects. Turn on Keep drifting to coast after release.
            </p>
            <h2>Vehicles and suits</h2>
            <p>
              Use the rocket icon to switch vehicles. Pick a suit from the helmet menu to return to
              a spacewalk.
            </p>
            <h2>Black holes</h2>
            <p>
              Autopilot stops at a safe distance. Fly closer to enter a black hole and emerge
              somewhere new. Move or look around after you emerge to skip the camera sweep.
            </p>
            <h2>Simulation and credits</h2>
            <small>
              Open the Universe map and choose Solar System to see all eight planets in 3D. Zoom in
              for a close-up. The map uses a linear distance scale. The planets use approximate{" "}
              <a
                href="https://ssd.jpl.nasa.gov/planets/approx_pos.html"
                target="_blank"
                rel="noreferrer"
              >
                JPL elements
              </a>
              . Other orbits are simplified. Black hole disks are illustrative.
              <br />
              <a href="https://github.com/ofrohn/d3-celestial">Constellations by Olaf Frohn</a>
              {" · "}
              <a href="/planets/constellations-LICENSE.txt">License</a>
              <br />
              Maps by{" "}
              <a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noreferrer">
                Solar System Scope
              </a>{" "}
              ·{" "}
              <a
                href="https://creativecommons.org/licenses/by/4.0/"
                target="_blank"
                rel="noreferrer"
              >
                CC BY 4.0
              </a>
            </small>
          </div>
        ) : (
          <>
            <dl className="orbit-guide">
              {controls[device].map(([action, ...keys]) => (
                <div className="pref-row" key={action}>
                  <dt>{action}</dt>
                  <dd>
                    {keys.map((key) => (
                      <kbd key={key}>{key}</kbd>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
            {device === "Touch" && (
              <small>Adjust the virtual sticks in Settings → Flight → Joysticks.</small>
            )}
          </>
        )}
      </div>
      <footer>
        <button aria-expanded={guide} onClick={() => setGuide(!guide)}>
          {guide ? "Back to controls" : "Flight guide and credits"}
          <svg
            width="15"
            height="15"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <path d={guide ? "M10 3 5 8l5 5" : "m6 3 5 5-5 5"} />
          </svg>
        </button>
      </footer>
    </div>
  );
}
