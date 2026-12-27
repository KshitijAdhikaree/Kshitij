import VirtualFlight from "./VirtualFlight";
import Link from "next/link";
import { useCallback, useRef, useEffect, useState } from "react";
import { fleet, suits } from "./flightOptions";
import { systems, kmPerUnit } from "./orbits";
import FlightSettings, { defaults, loadSettings, storage } from "./FlightSettings";
import dynamic from "next/dynamic";
import { catalog, entries } from "./universeCatalog";
const AstronomicalMap = dynamic(() => import("./AstronomicalMap"), { ssr: false });

import { LY_KM, formatDistance, formatETA, formatKm } from "./spaceDistance";

function FlightStats({ flight, index }) {
  const [stats, setStats] = useState(() => flight.current.telemetry);
  useEffect(() => {
    const update = () => {
      const data = flight.current.telemetry;
      if (data?.index === index) setStats(data);
    };
    update();
    const timer = setInterval(update, 250);
    return () => clearInterval(timer);
  }, [flight, index]);
  const units = flight.current.settings.units;
  const covered = formatDistance(stats?.covered, units);
  const remaining = formatDistance(stats?.remaining, units);
  const total = stats && stats.covered + stats.remaining;
  const percent = total ? Math.min(99.9, Math.floor((stats.covered / total) * 1000) / 10) : 0;
  return (
    <>
      <div className="orbit-route">
        <strong>{stops[index][0]}</strong>
        <span>
          {stats?.drive} · {percent}%
        </span>
      </div>
      <div
        className="orbit-progress"
        role="progressbar"
        aria-label="Flight progress"
        aria-valuenow={percent}
        aria-valuetext={`${percent}% · ${covered} covered · ${remaining} left`}
      >
        <div style={{ transform: `scaleX(${percent / 100})` }} />
      </div>
      <div className="orbit-stats">
        <span>
          Covered <b>{covered}</b>
        </span>
        <span>
          Left <b>{remaining}</b>
        </span>
        <span>
          Speed{" "}
          <b>
            {stats?.speed > LY_KM / 10 ? formatDistance(stats.speed) : formatKm(stats?.speed)}/s
          </b>
        </span>
        <span>
          ETA <b>{formatETA(stats?.eta)}</b>
        </span>
      </div>
    </>
  );
}

function Readout({ flight, index }) {
  const [value, setValue] = useState();
  useEffect(() => {
    const update = () =>
      setValue(index == null ? flight.current.speed : flight.current.ranges?.[index]);
    update();
    const timer = setInterval(update, 300);
    return () => clearInterval(timer);
  }, [flight, index]);
  return (
    <span title={index == null ? undefined : formatKm(value)}>
      {index == null
        ? (value > LY_KM / 10 ? formatDistance(value) : formatKm(value)) + "/s"
        : formatDistance(value, flight.current.settings.units)}
    </span>
  );
}

const stops = [
  [
    "Saturn",
    "Look for gaps between the rings. What looks like a solid disk is made of countless orbiting pieces of ice and rock.",
  ],
  [
    "Jupiter",
    "The darker stripes are called belts and the lighter ones are zones. Winds in neighboring bands can blow in opposite directions.",
  ],
  [
    "Mars",
    "The red tint comes from iron minerals that rusted in the dust. Winds carry that dust across the planet.",
  ],
  [
    "The Moon",
    "The dark plains are called maria, Latin for seas. Ancient lava flooded huge impact basins and cooled into rock.",
  ],
  ["Gaia BH1", catalog["Gaia BH1"].fact],
  [
    "Mercury",
    "The smallest planet is also the closest to the Sun. Its surface is covered in impact craters.",
  ],
  [
    "Venus",
    "Thick clouds hide the hottest planetary surface in our solar system. The atmosphere traps heat below them.",
  ],
  ["Earth", "Oceans cover about 71% of Earth's surface. Look nearby for our Moon."],
  ["Uranus", "Uranus spins almost on its side. Its faint rings follow that unusual tilt."],
  ["Neptune", "Winds on this distant blue planet can travel faster than sound."],
  ["Sun", "Our star shines because hydrogen nuclei fuse into helium in its core."],
  ...entries.slice(11).map((e) => [e.name, e.fact]),
];
const solarOrder = [
  "Sun",
  "Mercury",
  "Venus",
  "Earth",
  "Mars",
  "Jupiter",
  "Saturn",
  "Uranus",
  "Neptune",
];
const groups = [
  ["Sun & planets", solarOrder.map((name) => catalog[name])],
  ["Moons", entries.filter((e) => e.type === "Moon")],
  ["Dwarf planets", entries.filter((e) => e.type === "Dwarf planet")],
  ["Asteroids & comets", entries.filter((e) => ["Asteroid", "Comet"].includes(e.type))],
  ["Belts & clouds", entries.filter((e) => e.type === "Region")],
  ["Stars", entries.filter((e) => e.type === "Star" && e.name !== "Sun")],
  ["Exoplanets", entries.filter((e) => e.type === "Exoplanet")],
  ["Black holes & pulsars", entries.filter((e) => ["Black hole", "Pulsar"].includes(e.type))],
  ["Nebulae", entries.filter((e) => e.type === "Nebula")],
  ["Galaxies", entries.filter((e) => e.type === "Galaxy")],
  [
    "Clusters & superclusters",
    entries.filter((e) => ["Galaxy cluster", "Supercluster"].includes(e.type)),
  ],
  ["Illustrative regions", entries.filter((e) => e.type === "Illustration")],
];
const normalizeSearch = (value) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
function Destinations({ flight, failed, navigate }) {
  const [query, setQuery] = useState("");
  const [ranges, setRanges] = useState(flight.current.ranges);
  const list = useRef(null);
  const term = normalizeSearch(query);
  const sections = groups
    .map(([title, items]) => [
      title,
      items.filter((e) =>
        [e.name, e.type, e.type + "s", title.includes("&") ? "" : title, e.parent || ""].some((v) =>
          normalizeSearch(v).includes(term),
        ),
      ),
    ])
    .filter(([, items]) => items.length);
  const matches = sections.flatMap(([, items]) => items);
  useEffect(() => {
    if (failed) return;
    const view = flight.current;
    const timer = setInterval(() => setRanges(view.ranges), 300);
    return () => clearInterval(timer);
  }, [flight, failed]);
  useEffect(() => {
    const view = flight.current;
    const grid = list.current;
    grid.scrollTop = 0;
    if (failed) return;
    view.gallery = grid;
    const observer = new IntersectionObserver(
      (changes) => {
        for (const { target, isIntersecting } of changes)
          target.toggleAttribute("data-visible", isIntersecting);
      },
      { root: grid, rootMargin: "80px" },
    );
    grid.querySelectorAll("button").forEach((card) => observer.observe(card));
    return () => {
      observer.disconnect();
      if (view.gallery === grid) view.gallery = null;
    };
  }, [flight, failed, term]);
  return (
    <>
      <h1>Destinations</h1>
      <label className="destination-search">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          aria-hidden="true"
        >
          <circle cx="10" cy="10" r="7" />
          <path d="m15 15 6 6" />
        </svg>
        <input
          type="search"
          aria-label="Search destinations"
          placeholder="Search destinations"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              const hit =
                matches.find((o) => normalizeSearch(o.name) === term) ||
                (matches.length === 1 && matches[0]);
              if (hit) navigate(entries.indexOf(hit));
            }
          }}
        />
      </label>
      {failed && <p>3D unavailable. Choose an object to learn about it.</p>}
      <div className="destinations" ref={list}>
        {!matches.length && <p>No destinations found. Try a name or object type.</p>}
        {sections.map(([title, items]) => (
          <section key={title}>
            <h2>{title}</h2>
            {items.map((item) => {
              const i = entries.indexOf(item);
              return (
                <button key={item.name} aria-label={item.name} onClick={() => navigate(i)}>
                  {!failed && (
                    <canvas
                      className="model-preview"
                      width="288"
                      height="208"
                      aria-hidden="true"
                      data-world={i}
                    />
                  )}
                  {item.name}
                  {!failed && (
                    <span>{formatDistance(ranges?.[i], flight.current.settings.units)}</span>
                  )}
                </button>
              );
            })}
          </section>
        ))}
      </div>
    </>
  );
}
const utilities = ["Settings", "Help"];
export default function LostAstronaut() {
  const canvas = useRef(null),
    flight = useRef({ settings: defaults });
  const [panel, setPanel] = useState(null),
    [destination, setDestination] = useState(null),
    [first, setFirst] = useState(false),
    [settings, setSettings] = useState(defaults),
    [ride, setRide] = useState(0),
    [finish, setFinish] = useState(0),
    [failed, fail] = useState(false);
  const toggleCamera = useCallback(() => {
    if (flight.current.cinematic) return;
    flight.current.first = !flight.current.first;
    setFirst(flight.current.first);
  }, []);
  useEffect(() => {
    flight.current.panel = panel;
  }, [panel]);
  function applySettings(next) {
    if (!next.remember || !next.resume) storage("trip", null);
    if (!next.remember) next.resume = false;
    flight.current.settings = next;
    setSettings(next);
    storage("settings", next.remember ? next : null);
    flight.current.audio?.start();
  }
  function equip(vehicle, suit) {
    setRide(vehicle);
    setFinish(suit);
    Object.assign(flight.current, { ride: vehicle, finish: suit });
    flight.current.equip?.(vehicle, suit);
    setPanel(null);
  }
  function navigate(i) {
    if (flight.current.cinematic) return;
    if (!failed) {
      flight.current.telemetry = null;
      flight.current.target = i;
      setDestination(i);
    }
    setPanel(failed ? i : null);
  }
  useEffect(() => {
    let gone = false,
      dispose;
    const view = flight.current;
    view.toggleCamera = toggleCamera;
    view.endFlight = () => {
      view.target = null;
      setDestination(null);
    };
    view.settings = loadSettings();
    setSettings(view.settings);
    const trip = view.settings.resume && storage("trip");
    if (
      trip &&
      (!trip.origin ||
        (Array.isArray(trip.origin) &&
          trip.origin.length === 3 &&
          trip.origin.every(Number.isFinite))) &&
      Number.isInteger(trip.ride) &&
      fleet[trip.ride] &&
      Number.isInteger(trip.finish) &&
      suits[trip.finish] &&
      Array.isArray(trip.position) &&
      trip.position.length === 3 &&
      [...trip.position, trip.yaw, trip.pitch, trip.distance, trip.time].every(Number.isFinite)
    ) {
      view.trip = trip;
      view.ride = trip.ride;
      view.finish = trip.finish;
      view.first = Boolean(trip.first);
      setFirst(view.first);
      setRide(view.ride);
      setFinish(view.finish);
    }
    const cameraKey = (event) => {
      if (
        event.key.toLowerCase() !== "c" ||
        event.repeat ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.target.matches?.("input,select,textarea")
      )
        return;
      toggleCamera();
    };
    window.addEventListener("keydown", cameraKey);
    const element = canvas.current;
    const lost = () => {
      delete element.parentElement.querySelector(".orbit-home").dataset.rendered;
      fail(true);
      setPanel("map");
    };
    element.addEventListener("webglcontextlost", lost);
    view.toggleMap = () => setPanel((old) => (old === "map" ? null : "map"));
    view.toggleChart = () =>
      setPanel((old) => (old === "Astronomical map" ? null : "Astronomical map"));
    view.close = () => {
      view.dismissArrival?.();
      setPanel(null);
    };
    view.closeInfo = () => setPanel((current) => (current === "Astronomical map" ? current : null));
    view.arrive = (i) => setPanel(i);
    view.depart = (i) => setPanel((current) => (current === i ? null : current));
    import("./spaceScene")
      .then(({ mount }) => {
        if (!gone) dispose = mount(canvas.current, view);
      })
      .catch(() => {
        if (!gone) {
          fail(true);
          setPanel("map");
        }
      });
    return () => {
      window.removeEventListener("keydown", cameraKey);
      element.removeEventListener("webglcontextlost", lost);
      gone = true;
      dispose?.();
    };
  }, [toggleCamera]);
  const [name, fact] = Number.isInteger(panel) ? stops[panel] : [];
  return (
    <section
      className="orbit"
      aria-label="Astronomy explorer"
      onPointerDownCapture={() => flight.current.audio?.start()}
      onClickCapture={(e) => {
        if (e.target.closest("button,select,input")) flight.current.audio?.click();
      }}
    >
      <canvas
        ref={canvas}
        tabIndex={0}
        aria-label="Free flight. WASD to fly, Q and E to descend and rise. Drag or use arrows to orbit. C switches view. N opens destinations."
      />
      <div
        className="orbit-arrival"
        role="status"
        aria-atomic="true"
        ref={(node) => {
          flight.current.arrival = node;
        }}
      >
        <span />
        <strong />
        <span />
      </div>
      <div
        className="orbit-labels"
        aria-hidden="true"
        ref={(node) => {
          flight.current.labels = node;
        }}
      >
        {stops.map(([label]) => (
          <span key={label} hidden>
            {label}
          </span>
        ))}
      </div>
      <output
        className="orbit-fps"
        hidden={!settings.fps}
        ref={(node) => {
          flight.current.fps = node;
        }}
      />
      {!failed && (panel === null || Number.isInteger(panel)) && (
        <VirtualFlight flight={flight} settings={settings} />
      )}
      <Link href="/" className="orbit-home" aria-label="404 — Go home">
        404
      </Link>
      {destination !== null && panel === null && !failed && (
        <div className="orbit-autopilot">
          <div>
            <small>Autopilot</small>
            <FlightStats key={destination} flight={flight} index={destination} />
          </div>
          <button
            type="button"
            aria-label="Cancel autopilot"
            title="Cancel autopilot"
            onClick={() => flight.current.endFlight()}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 20 20"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M5 5l10 10M5 15L15 5" />
            </svg>
          </button>
        </div>
      )}
      <div className="orbit-tools" role="group" aria-label="Flight controls">
        <button
          type="button"
          className="orbit-menu"
          title="Destinations"
          aria-label={panel === "map" ? "Close destinations" : "Open destinations"}
          aria-expanded={panel === "map"}
          aria-controls={panel === "map" ? "orbit-destinations" : undefined}
          onClick={() => {
            setPanel((current) => (current === "map" ? null : "map"));
          }}
        >
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="m15.5 15.5 5 5" />
          </svg>
        </button>
        {!failed &&
          ["Vehicles", "Suits", "Astronomical map"].map((key) => {
            const open = panel === key;
            return (
              <button
                key={key}
                type="button"
                className="orbit-menu orbit-shortcut"
                title={key}
                aria-label={`${open ? "Close" : "Open"} ${key.toLowerCase()}`}
                aria-expanded={open}
                aria-controls={open ? "orbit-destinations" : undefined}
                onClick={() => {
                  setPanel(open ? null : key);
                }}
              >
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.65"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  {key === "Astronomical map" ? (
                    <>
                      <path d="M3 5.5 9 3l6 2.5L21 3v15.5L15 21l-6-2.5L3 21Z" />
                      <path d="M9 3v15.5m6-13V21" />
                    </>
                  ) : key === "Vehicles" ? (
                    <>
                      <path d="M8 14c1-6 6-12 13-11 1 7-5 12-11 13zM9 10H5l-3 4h6m6 1v4l-4 3v-6M6 17l-3 4 4-2" />
                      <circle cx="15.5" cy="8.5" r="1.8" />
                    </>
                  ) : (
                    <>
                      <path d="M3 10a9 9 0 0 1 18 0v4a8 8 0 0 1-4 6H7a8 8 0 0 1-4-6zM7 20v2h10v-2M1 10v4m22-4v4" />
                      <rect x="6" y="7" width="12" height="9" rx="3.5" />
                      <path d="M9 11q0-1 1-1h1" />
                    </>
                  )}
                </svg>
              </button>
            );
          })}
      </div>
      {!failed && (
        <div className="orbit-tools orbit-utilities" role="group" aria-label="Explorer options">
          <button
            type="button"
            className="orbit-menu orbit-camera"
            aria-keyshortcuts="C"
            title={first ? "Switch to third person (C)" : "Switch to first person (C)"}
            onClick={toggleCamera}
          >
            {first ? "FPP" : "TPP"}
          </button>
          {utilities.map((item) => (
            <button
              key={item}
              type="button"
              className="orbit-menu orbit-shortcut"
              title={item}
              aria-label={item}
              aria-expanded={panel === item}
              aria-controls={panel === item ? "orbit-destinations" : undefined}
              onClick={() => setPanel(panel === item ? null : item)}
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                {item === "Settings" ? (
                  <>
                    <path d="M10 2h4l.6 2.6 2.1 1.2 2.6-.8 2 3.5-2 1.9v3.2l2 1.9-2 3.5-2.6-.8-2.1 1.2L14 22h-4l-.6-2.6-2.1-1.2-2.6.8-2-3.5 2-1.9v-3.2l-2-1.9 2-3.5 2.6.8 2.1-1.2Z" />
                    <circle cx="12" cy="12" r="3.5" />
                  </>
                ) : (
                  <>
                    <circle cx="12" cy="12" r="9.5" />
                    <path d="M9.2 9a2.85 2.85 0 1 1 4.2 2.7c-1 .55-1.4 1-1.4 2.1M12 17h.01" />
                  </>
                )}
              </svg>
            </button>
          ))}
        </div>
      )}
      {panel === "Astronomical map" && (
        <AstronomicalMap
          flight={flight}
          destination={destination}
          navigate={navigate}
          close={() => setPanel(null)}
        />
      )}
      {panel !== null && panel !== "Astronomical map" && (
        <aside
          id="orbit-destinations"
          className="observation"
          aria-label="Flight menu"
          data-bottom={utilities.includes(panel)}
        >
          {panel === "Settings" ? (
            <FlightSettings
              settings={settings}
              host={canvas}
              change={(key, value) => applySettings({ ...settings, [key]: value })}
              reset={() => applySettings({ ...defaults })}
            />
          ) : panel === "Help" ? (
            <>
              <h1>Help</h1>
              <p>
                Choose a destination to start autopilot. Move with WASD, Q/E or the left touch
                control to take over. Looking around keeps autopilot on. Facts appear on arrival and
                close when you fly away.
              </p>
              <h2>Keyboard & mouse</h2>
              <dl className="orbit-guide">
                <dt>Fly</dt>
                <dd>W A S D</dd>
                <dt>Descend / rise</dt>
                <dd>Q / E</dd>
                <dt>Boost</dt>
                <dd>Hold Shift</dd>
                <dt>Look around</dt>
                <dd>Drag or arrows</dd>
                <dt>Zoom</dt>
                <dd>Scroll wheel</dd>
                <dt>Switch camera</dt>
                <dd>C</dd>
                <dt>Destinations</dt>
                <dd>N</dd>
                <dt>Astronomical map</dt>
                <dd>M</dd>
                <dt>Close panel</dt>
                <dd>Esc</dd>
              </dl>
              <h2>Controller</h2>
              <dl className="orbit-guide">
                <dt>Fly / look</dt>
                <dd>Left / right stick</dd>
                <dt>Rise / descend</dt>
                <dd>RT / LT</dd>
                <dt>Boost</dt>
                <dd>Hold A</dd>
                <dt>Switch camera</dt>
                <dd>Y</dd>
                <dt>Universe map</dt>
                <dd>X</dd>
                <dt>Destinations</dt>
                <dd>Menu</dd>
                <dt>Browse / select</dt>
                <dd>D-pad / A</dd>
                <dt>Cancel autopilot / back</dt>
                <dd>B</dd>
              </dl>
              <h2>Touch</h2>
              <p>
                Use the left stick to fly and the right stick to look around. Hold the single arrows
                to descend or rise and the double arrow to boost. Adjust both sticks in Settings
                under Joysticks.
              </p>
              <small>
                Use the rocket to switch vehicles or the helmet to choose a suit and return to
                spacewalk mode.
              </small>
            </>
          ) : panel === "map" ? (
            <Destinations flight={flight} failed={failed} navigate={navigate} />
          ) : panel === "Vehicles" || panel === "Suits" ? (
            <>
              <h1>{panel}</h1>
              {panel === "Vehicles" && (
                <div className="flight-status">
                  {ride ? fleet[ride].name : "Current speed"} <Readout flight={flight} />
                </div>
              )}
              {panel === "Suits" && <p>Choose a suit to return to spacewalk mode.</p>}
              <div
                className="fleet-list"
                ref={(node) => {
                  flight.current.gallery = node;
                }}
              >
                {(panel === "Vehicles" ? fleet.slice(1) : suits).map((item, index) => {
                  const i = panel === "Vehicles" ? index + 1 : index;
                  return (
                    <button
                      key={item.name}
                      aria-pressed={panel === "Vehicles" ? ride === i : finish === i}
                      onClick={() => (panel === "Vehicles" ? equip(i, finish) : equip(0, i))}
                    >
                      <canvas
                        className="model-preview"
                        aria-hidden="true"
                        width="288"
                        height="208"
                        data-vehicle={panel === "Vehicles" ? i : 0}
                        data-suit={panel === "Suits" ? i : finish}
                      />
                      {item.name}
                      <span>
                        {item.speed ? item.speed + "M km/s" : finish === i ? "Selected" : ""}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <h1>{name}</h1>
              {catalog[name].type === "Black hole" && (
                <small>
                  Safe observation point. Fly closer to enter. Boost away before the pull takes
                  over.
                </small>
              )}
              {!failed && (
                <div className="flight-status">
                  To center <Readout key={panel} flight={flight} index={panel} />
                </div>
              )}
              {systems[name][1] > 0 && (
                <small>
                  Mean distance from {catalog[name].parent || "the Sun"} ·{" "}
                  {formatDistance(systems[name][1] * kmPerUnit, settings.units)}
                </small>
              )}
              <p>{fact}</p>
            </>
          )}
          {Number.isInteger(panel) && (
            <button aria-label="Close" onClick={() => setPanel(failed ? "map" : null)}>
              ×
            </button>
          )}
          {panel === "Help" && (
            <small>
              Distances are measured to the center of each body. The simulation uses circular
              orbits, enlarged bodies and illustrative black hole disks.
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
          )}
        </aside>
      )}
    </section>
  );
}
