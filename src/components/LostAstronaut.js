import FlightHelp from "./FlightHelp";
import LaunchStars, { launchDuration } from "./LaunchStars";
import PhotoPreview from "./PhotoPreview";
import FlightPanelHeader from "./FlightPanelHeader";
import VirtualFlight from "./VirtualFlight";
import { useCallback, useRef, useEffect, useState } from "react";
import { fleet, suits } from "./flightOptions";
import { systems, kmPerUnit } from "./orbits";
import FlightSettings, { defaults, loadSettings, storage, textureQuality } from "./FlightSettings";
import dynamic from "next/dynamic";
import { catalog, entries } from "./universeCatalog";
const AstronomicalMap = dynamic(() => import("./AstronomicalMap"), { ssr: false });

import { LY_KM, formatDistance, formatETA, formatKm } from "./spaceDistance";

function FlightStats({ flight, index }) {
  const [stats, setStats] = useState(() => flight.current.telemetry);
  useEffect(() => {
    const view = flight.current;
    view.onTelemetry = (data) => {
      if (data?.index === index) setStats(data);
    };
    view.onTelemetry(view.telemetry);
    return () => {
      delete view.onTelemetry;
    };
  }, [flight, index]);
  const units = flight.current.settings.units;
  const covered = formatDistance(stats?.covered, units);
  const remaining = formatDistance(stats?.remaining, units);
  const percent = Math.floor((stats?.progress ?? 0) * 1000) / 10;
  return (
    <div className="orbit-telemetry" data-drive={stats?.drive}>
      <small>Autopilot{stats?.drive && " · " + stats.drive}</small>
      <div className="orbit-route">
        <strong>{stops[index][0]}</strong>
        <span>{percent}%</span>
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
    </div>
  );
}

function Readout({ flight }) {
  const [value, setValue] = useState();
  useEffect(() => {
    const update = () => setValue(flight.current.speed);
    update();
    const timer = setInterval(update, 300);
    return () => clearInterval(timer);
  }, [flight]);
  return <span>{value > LY_KM / 10 ? formatDistance(value) : formatKm(value)}/s</span>;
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
function Destinations({ flight, failed, navigate, close }) {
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
      <FlightPanelHeader title="Destinations" close={close} />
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
      <div className="destinations pref-body" ref={list}>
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
function PhotoShutter({ flight }) {
  const [photo, setPhoto] = useState(null);
  const [status, setStatus] = useState("");
  useEffect(() => {
    if (!status || status === "Capturing") return;
    const timer = setTimeout(() => setStatus(""), 1800);
    return () => clearTimeout(timer);
  }, [status]);
  async function capture() {
    setStatus("Capturing");
    try {
      setPhoto(await flight.current.takePhoto());
      setStatus("");
    } catch {
      setStatus("Couldn’t capture photo. Try again.");
    }
  }
  return (
    <>
      <div className="orbit-shutter">
        <button
          type="button"
          title="Take photo"
          aria-label="Take photo"
          disabled={status === "Capturing"}
          onClick={capture}
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="10" />
            <path d="M14.5 7.5H3.1M17.2 12l-5.7-10M14.5 16.5l5.7-10M9.5 16.5h11.4M6.8 12l5.7 10M9.5 7.5l-5.7 10" />
          </svg>
        </button>
        <span role="status">{status}</span>
      </div>
      {photo && <PhotoPreview flight={flight} photo={photo} close={() => setPhoto(null)} />}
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
    [cameraNotice, setCameraNotice] = useState(""),
    [settings, setSettings] = useState(defaults),
    [ride, setRide] = useState(0),
    [finish, setFinish] = useState(0),
    [loading, setLoading] = useState(true),
    [launching, setLaunching] = useState(false),
    [sceneReady, setSceneReady] = useState(false),
    [failed, fail] = useState(false);
  const toggleCamera = useCallback(() => {
    if (flight.current.cinematic) return;
    flight.current.first = !flight.current.first;
    setFirst(flight.current.first);
    setCameraNotice(flight.current.first ? "Pilot view" : "Chase view");
  }, []);
  useEffect(() => {
    if (!cameraNotice) return;
    const timer = setTimeout(() => setCameraNotice(""), 1500);
    return () => clearTimeout(timer);
  }, [cameraNotice]);
  useEffect(() => {
    flight.current.panel = panel;
  }, [panel]);
  useEffect(() => {
    if (!launching) return;
    const timer = setTimeout(() => setLoading(false), launchDuration + 250);
    return () => clearTimeout(timer);
  }, [launching]);
  function startFlight() {
    canvas.current?.focus({ preventScroll: true });
    if (settings.motion || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setLoading(false);
    } else {
      setLaunching(true);
      flight.current.beginLaunch?.(launchDuration);
      const volume = storage("settings")?.volume == null ? 25 : settings.volume;
      flight.current.audio?.launch(launchDuration / 1000, volume);
    }
  }
  const flying = panel === null;
  const mini = panel !== "Astronomical map";
  function applySettings(next) {
    next.textures = textureQuality(next.quality);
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
  function navigate(i, fromMap = false) {
    if (flight.current.cinematic) return;
    if (!failed) {
      flight.current.telemetry = null;
      flight.current.fromMap = fromMap;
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
      setLoading(false);
      fail(true);
      setPanel("map");
    };
    view.sceneReady = () => {
      if (!gone) setSceneReady(true);
    };
    view.sceneFailed = () => {
      if (!gone) lost();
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
    import("./spaceScene")
      .then(({ mount }) => {
        if (!gone) dispose = mount(canvas.current, view);
      })
      .catch(() => {
        if (!gone) {
          setLoading(false);
          fail(true);
          setPanel("map");
        }
      });
    return () => {
      window.removeEventListener("keydown", cameraKey);
      element.removeEventListener("webglcontextlost", lost);
      gone = true;
      dispose?.();
      delete view.sceneReady;
      delete view.sceneFailed;
    };
  }, [toggleCamera]);
  const [name, fact] = Number.isInteger(panel) ? stops[panel] : [];
  const cameraAction = first ? "Switch to chase view" : "Switch to pilot view";
  return (
    <section
      className="orbit"
      aria-label="Astronomy explorer"
      onPointerDownCapture={() => flight.current.audio?.start()}
      onClickCapture={(e) => {
        if (!loading && e.target.closest("button,select,input")) flight.current.audio?.click();
      }}
    >
      <canvas
        ref={canvas}
        tabIndex={0}
        aria-label="Free flight. WASD to fly, Q and E to descend and rise. Drag or use arrows to orbit. C switches view. N opens destinations."
      />
      {loading && (
        <div
          className="flight-loader"
          data-ready={sceneReady}
          style={{ "--launch-duration": launchDuration + "ms" }}
          data-launching={launching ? "true" : undefined}
          aria-hidden={launching ? "true" : undefined}
          onTransitionEnd={(event) => {
            if (launching && event.target === event.currentTarget && event.propertyName === "opacity")
              setLoading(false);
          }}
        >
          <div className="flight-loader__stars" aria-hidden="true" />
          {launching && <LaunchStars flight={flight} />}
          <div className="flight-loader__console">
            <div className="flight-loader__instrument" aria-hidden="true">
              <div className="flight-loader__planet">
                <div className="flight-loader__titan-shadow" />
              </div>
              <div className="flight-loader__titan" />
            </div>
            <div className="flight-loader__brief">
              <div className="flight-loader__eyebrow">Flight briefing</div>
              <h1>Lost in<br />space<span>.</span></h1>
              <p className="flight-loader__status" role="status">
                {sceneReady ? "Flight systems ready" : "Preparing flight systems"}
              </p>
              <div className="flight-loader__action">
                {sceneReady ? (
                  <button type="button" className="flight-loader__skip" disabled={launching} onClick={startFlight}>
                    Skip to flight
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M3 12h17m-7-7 7 7-7 7" stroke="currentColor" strokeWidth="1.7" />
                    </svg>
                  </button>
                ) : <div className="flight-loader__rule" aria-hidden="true" />}
              </div>
              <div className="flight-loader__hint">
                <p className="flight-loader__desktop">
                  <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Fly</span>
                  <span><kbd>Drag</kbd> Look around</span>
                </p>
                <p className="flight-loader__touch">Drag on the left to fly, on the right to look around.</p>
              </div>
            </div>
          </div>
        </div>
      )}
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
      {!failed && (flying || Number.isInteger(panel)) && (
        <VirtualFlight flight={flight} settings={settings} />
      )}
      {flying && !failed && <PhotoShutter flight={flight} />}
      {destination !== null && flying && !failed && (
        <div className="orbit-autopilot" role="region" aria-label="Autopilot">
          <FlightStats key={destination} flight={flight} index={destination} />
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
          ["Vehicles", "Suits"].map((key) => {
            const open = panel === key;
            return (
              <button
                key={key}
                type="button"
                className="orbit-menu orbit-shortcut"
                title={key}
                aria-label={`${open ? "Close" : "Open"} ${key.toLowerCase()}`}
                aria-expanded={open}
                aria-controls={
                  open ? "orbit-destinations" : undefined
                }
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
                  {key === "Vehicles" ? (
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
      <div className="orbit-camera-notice" role="status" aria-atomic="true">
        {cameraNotice && <span key={cameraNotice} data-reduced={settings.motion}>{cameraNotice}</span>}
      </div>
      {!failed && (
        <div className="orbit-tools orbit-utilities" role="group" aria-label="Explorer options">
          <button
            type="button"
            className="orbit-menu orbit-camera"
            aria-keyshortcuts="C"
            aria-label={cameraAction}
            onClick={toggleCamera}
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
              {first ? (
                <>
                  <path d="M2 12Q6 5 12 5T22 12Q18 19 12 19T2 12Z" />
                  <circle cx="12" cy="12" r="3.2" />
                </>
              ) : (
                <>
                  <path d="M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z" />
                  <circle cx="12" cy="13" r="4" />
                </>
              )}
            </svg>
            <span aria-hidden="true">{cameraAction} (C)</span>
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
      {!failed && !loading && (
        <AstronomicalMap
          flight={flight}
          mini={mini}
          expand={() => setPanel("Astronomical map")}
          change={(key, value) => applySettings({ ...settings, [key]: value })}
          destination={destination}
          navigate={navigate}
          close={() => {
            if (panel === "Astronomical map") setPanel(null);
          }}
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
              close={() => setPanel(null)}
              settings={settings}
              host={canvas}
              change={(key, value) => applySettings({ ...settings, [key]: value })}
              reset={() => applySettings({ ...defaults })}
            />
          ) : panel === "Help" ? (
            <FlightHelp settings={settings} close={() => setPanel(null)} />
          ) : panel === "map" ? (
            <div className="flight-prefs flight-gallery">
              <Destinations
                flight={flight}
                failed={failed}
                navigate={navigate}
                close={() => setPanel(null)}
              />
            </div>
          ) : panel === "Vehicles" || panel === "Suits" ? (
            <div className="flight-prefs flight-gallery" key={panel}>
              <FlightPanelHeader title={panel} close={() => setPanel(null)} />
              <div
                className="fleet-list pref-body"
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
                      {item.speed && <span>{item.speed}M km/s</span>}
                    </button>
                  );
                })}
              </div>
              {panel === "Vehicles" ? (
                <footer className="flight-status">
                  {ride ? fleet[ride].name : "Current speed"} <Readout flight={flight} />
                </footer>
              ) : (
                <footer>Choose a suit to return to spacewalk mode.</footer>
              )}
            </div>
          ) : (
            <div className="flight-prefs flight-facts" key={name}>
              <FlightPanelHeader
                title={name}
                category={catalog[name].type}
                close={() => setPanel("map")}
              />
              <div className="pref-body">
                {systems[name][1] > 0 && (
                  <dl>
                    <div>
                      <dt>Mean distance from {catalog[name].parent || "the Sun"}</dt>
                      <dd>{formatDistance(systems[name][1] * kmPerUnit, settings.units)}</dd>
                    </div>
                  </dl>
                )}
                <p>{fact}</p>
              </div>
            </div>
          )}
        </aside>
      )}
    </section>
  );
}
