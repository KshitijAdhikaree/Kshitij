import { useLayoutEffect, useRef, useState } from "react";
import { entries, kmPerUnit } from "./universeCatalog";
import { formatDistance } from "./spaceDistance";
import { localProjection } from "./localProjection";

const compass = (
  <svg className="mini-compass" viewBox="-100 -100 200 200" aria-hidden="true">
    <g fill="none" stroke="#86dfff" strokeOpacity=".28">
      <circle r="98" />
      <circle r="76" />
      <circle r="51" />
      <circle r="26" />
      <path d="M-76 0H76M0 -76V76" strokeDasharray="2 4" />
    </g>
    {Array.from({ length: 72 }, (_, i) =>
      i % 18 > 2 && i % 18 < 16 ? (
        <path
          key={i}
          transform={`rotate(${i * 5})`}
          d={i % 3 ? "M0 -94v3" : "M0 -94v8"}
          stroke={i % 3 ? "#89cfff75" : "#a1eaff"}
          strokeWidth={i % 3 ? 1 : 1.6}
        />
      ) : null,
    )}
    <g textAnchor="middle" fill="#ddf6ff" fontSize="11" fontWeight="700">
      <text y="-82" fill="#ffbc8c">0°</text>
      <text x="87" y="4">90°</text>
      <text y="91">180°</text>
      <text x="-87" y="4" textLength="19" lengthAdjust="spacingAndGlyphs">270°</text>
    </g>
  </svg>
);
export default function MiniMap({ flight, destination, Globe, expand }) {
  const chart = useRef(null);
  const [frame, update] = useState(null);
  useLayoutEffect(() => {
    let id, previous, last;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const tick = (now) => {
      id = requestAnimationFrame(tick);
      if (last != null && now - last < 32) return;
      if (!chart.current.clientWidth) return;
      const snapshot = flight.current.localSnapshot?.();
      if (!snapshot) return;
      const { clientWidth, clientHeight } = chart.current;
      const dt = last == null ? 0 : (now - last) / 1000;
      const frame = localProjection(
        snapshot,
        clientWidth,
        clientHeight,
        destination,
        flight.current.settings.motion || reduced.matches ? null : previous,
        dt,
      );
      previous = frame.span;
      last = now;
      update(frame);
    };
    tick(performance.now());
    return () => cancelAnimationFrame(id);
  }, [flight, destination]);

  const nearest = frame?.nearest;
  return (
    <button type="button" className="ua-mini" aria-label="Open astronomical map" onClick={expand}>
      <span className="mini-chart" ref={chart}>
        {compass}
        {frame && (
          <>
            <svg width="100%" height="100%" aria-hidden="true">
              <g transform={`translate(${frame.cx} ${frame.cy}) rotate(${frame.angle * 180 / Math.PI})`}>
                <path d="M0 0 70 -29 A76 76 0 0 1 70 29Z" fill="#50eaff24" transform={`scale(${frame.radius / 76})`} />
              </g>
              {frame.route && (
                <g stroke="#ffbd8d" strokeWidth="1.6">
                  <line
                    x1={frame.cx}
                    y1={frame.cy}
                    x2={frame.route.x}
                    y2={frame.route.y}
                    strokeDasharray="4 4"
                  />
                  <circle cx={frame.route.x} cy={frame.route.y} r="6" fill="none" />
                </g>
              )}
            </svg>
            {frame.items.map(({ i, x, y, size }) => (
              <span
                key={i}
                className="mini-body"
                data-name={entries[i].name}
                style={{ left: x, top: y, "--size": size + "px" }}
              >
                <Globe i={i} />
              </span>
            ))}
            <span className="ua-ship" aria-label="Your position" role="img">
              <svg
                role="img"
                aria-label="Flight direction"
                width="24"
                height="24"
                style={{ transform: "rotate(" + frame.angle + "rad)" }}
              >
                <path d="M23 12 3 3l4 9-4 9Z" fill="#91f6ff" stroke="#031c30" strokeWidth="1.5" />
              </svg>
            </span>
          </>
        )}
      </span>
      <span className="mini-readout">
        {nearest && (
          <>
            <span>{entries[nearest.i].name}</span>
            <span>{formatDistance(nearest.range * kmPerUnit, flight.current.settings.units)}</span>
          </>
        )}
      </span>
    </button>
  );
}
