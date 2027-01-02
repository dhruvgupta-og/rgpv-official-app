import React, { useEffect, useRef, useState } from "react";

const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];

/** Tick marks around a 600 x 600 dial. Every `major`-th one is longer. */
function ticks(count: number, from: number, to: number, major = 0, majorTo = to) {
  let d = "";
  for (let i = 0; i < count; i++) {
    const a = (i * 2 * Math.PI) / count;
    const end = major && i % major === 0 ? majorTo : to;
    const at = (r: number) => `${(300 + r * Math.cos(a)).toFixed(1)} ${(300 + r * Math.sin(a)).toFixed(1)}`;
    d += `M${at(from)}L${at(end)}`;
  }
  return d;
}

const OUTER_TICKS = ticks(72, 290, 276, 9, 262);
const INNER_TICKS = ticks(40, 168, 158);
const MARK_TICKS = ticks(72, 284, 262, 9, 236);

type Stop = { key: string; text: string; label: string };
type RingName = "branch" | "sem";

const SEM_STOPS: Stop[] = SEMESTERS.map((n) => ({ key: String(n), text: String(n), label: `Semester ${n}` }));
/** Edges of the middle disc and the semester ring, as a share of the dial's radius. */
const HUB_EDGE = 68 / 300;
const FACE_EDGE = 176 / 300;

/** A finger or mouse button held down on a ring. */
type Grip = {
  ring: RingName;
  stops: Stop[];
  touch: boolean;
  startX: number;
  startY: number;
  /** Where the pointer was last, in degrees around the dial's middle. */
  pointerAt: number;
  /** The ring's own angle, and where it was over the last tenth of a second. */
  angle: number;
  trail: { time: number; angle: number }[];
  moved: boolean;
  /** Degrees turned so far, in either direction. */
  travel: number;
};

/** The same turn as an angle from -180 to 180. */
const shortWay = (degrees: number) => (((degrees % 360) + 540) % 360) - 180;

/** The stop that is at the arrow when the ring is turned to this angle. */
function stopAt(stops: Stop[], angle: number) {
  const n = stops.length;
  return stops[((Math.round((-angle * n) / 360) % n) + n) % n];
}

function Ring({ className, name, stops, value, radius, tickPath, angle, heldAt, onPick }: {
  className: string;
  name: string;
  stops: Stop[];
  value: string;
  radius: number;
  tickPath: string;
  angle: React.MutableRefObject<number | null>;
  /** The ring's angle while it is being dragged. */
  heldAt: number | null;
  onPick: (key: string) => void;
}) {
  const step = 360 / Math.max(stops.length, 1);
  const selected = Math.max(stops.findIndex((s) => s.key === value), 0);
  // Keep adding to the last angle, so the ring always takes the short way round.
  const target = -selected * step;
  const now = angle.current ?? target;
  angle.current = heldAt ?? now + shortWay(target - now);

  return (
    <div
      role="group"
      aria-label={name}
      className={`rr-ring ${className}${heldAt === null ? "" : " rr-held"}`}
      style={{ transform: `rotate(${angle.current}deg)`, "--turn": `${-angle.current}deg` } as React.CSSProperties}
    >
      <svg viewBox="0 0 600 600" aria-hidden="true"><path d={tickPath} /></svg>
      {stops.map((s, i) => {
        const a = (i * step * Math.PI) / 180;
        return (
          <button
            key={s.key}
            title={s.label}
            aria-label={s.label}
            aria-pressed={s.key === value}
            onClick={() => onPick(s.key)}
            style={{ left: `${(50 + radius * Math.cos(a)).toFixed(3)}%`, top: `${(50 + radius * Math.sin(a)).toFixed(3)}%` }}
          >
            {s.text}
          </button>
        );
      })}
    </div>
  );
}

/** Two rings that turn the chosen branch and semester to the arrow on the right. Tap a stop, or drag a ring round. */
export function Dial({ branches, branchId, sem, onPick }: {
  branches: { id: string; shortName: string; name: string }[];
  branchId: string;
  sem: number;
  onPick: (branchId: string, sem: number) => void;
}) {
  const dial = useRef<HTMLDivElement>(null);
  const branchAngle = useRef<number | null>(null);
  const semAngle = useRef<number | null>(null);
  const grip = useRef<Grip | null>(null);
  const justDragged = useRef(false);
  const [held, setHeld] = useState<{ ring: RingName; angle: number } | null>(null);

  const branchStops = branches.map((b) => ({ key: b.id, text: b.shortName, label: b.name }));
  // While a ring is dragged, the dial shows what is at the arrow. The page follows when it is let go.
  const shownBranch = held?.ring === "branch" ? stopAt(branchStops, held.angle).key : branchId;
  const shownSem = held?.ring === "sem" ? stopAt(SEM_STOPS, held.angle).key : String(sem);

  /** Where a point is on the dial: degrees around the middle, and distance from it (1 is the rim). */
  const locate = (x: number, y: number) => {
    const box = dial.current!.getBoundingClientRect();
    const dx = x - box.left - box.width / 2;
    const dy = y - box.top - box.height / 2;
    return { degrees: (Math.atan2(dy, dx) * 180) / Math.PI, distance: Math.hypot(dx, dy) / (box.width / 2) };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (!e.isPrimary) {
      // A second finger means a pinch, not a turn.
      grip.current = null;
      setHeld(null);
      return;
    }
    justDragged.current = false;
    if (e.button !== 0) return;
    const { degrees, distance } = locate(e.clientX, e.clientY);
    if (distance > 1 || distance < HUB_EDGE) return;
    const ring: RingName = distance > FACE_EDGE ? "branch" : "sem";
    grip.current = {
      ring,
      stops: ring === "branch" ? branchStops : SEM_STOPS,
      touch: e.pointerType !== "mouse",
      startX: e.clientX,
      startY: e.clientY,
      pointerAt: degrees,
      angle: (ring === "branch" ? branchAngle : semAngle).current ?? 0,
      trail: [],
      moved: false,
      travel: 0,
    };
  };

  /** Starts the turn once the pointer has moved. A swipe straight in or out from the middle scrolls the page instead. */
  const startTurn = (x: number, y: number) => {
    const g = grip.current;
    if (!g || g.moved) return;
    const dx = x - g.startX;
    const dy = y - g.startY;
    if (Math.hypot(dx, dy) < (g.touch ? 1 : 4)) return;
    const a = (g.pointerAt * Math.PI) / 180;
    const outward = Math.abs(dx * Math.cos(a) + dy * Math.sin(a));
    const around = Math.abs(dy * Math.cos(a) - dx * Math.sin(a));
    if (g.touch && outward > around) grip.current = null;
    else g.moved = true;
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!e.isPrimary) return;
    startTurn(e.clientX, e.clientY);
    const g = grip.current;
    if (!g?.moved) return;
    if (!g.touch) dial.current?.setPointerCapture(e.pointerId);
    const { degrees } = locate(e.clientX, e.clientY);
    const turned = shortWay(degrees - g.pointerAt);
    g.angle += turned;
    g.travel += Math.abs(turned);
    g.pointerAt = degrees;
    g.trail = [...g.trail, { time: e.timeStamp, angle: g.angle }].filter((t) => e.timeStamp - t.time < 100);
    setHeld({ ring: g.ring, angle: g.angle });
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const g = grip.current;
    if (!g || !e.isPrimary) return;
    grip.current = null;
    setHeld(null);
    if (!g.moved) return;
    // A shaky tap is still a tap.
    if (g.travel < 4) {
      (e.target as Element).closest("button")?.click();
      justDragged.current = true;
      return;
    }
    justDragged.current = true;
    // A flick carries the ring a little further.
    const resting = e.timeStamp - g.trail[g.trail.length - 1].time > 100;
    const speed = resting ? 0 : (g.angle - g.trail[0].angle) / Math.max(e.timeStamp - g.trail[0].time, 16);
    const carry = Math.max(-100, Math.min(100, speed * 140));
    const key = stopAt(g.stops, g.angle + carry).key;
    if (g.ring === "branch") onPick(key, sem);
    else onPick(branchId, Number(key));
  };

  const onPointerCancel = () => {
    grip.current = null;
    setHeld(null);
  };

  // React's own touchmove listener can't stop the page from scrolling, so this one is added by hand.
  const startTurnRef = useRef(startTurn);
  startTurnRef.current = startTurn;
  useEffect(() => {
    const el = dial.current;
    if (!el) return;
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 1) return;
      startTurnRef.current(e.touches[0].clientX, e.touches[0].clientY);
      if (grip.current?.moved && e.cancelable) e.preventDefault();
    };
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => el.removeEventListener("touchmove", onTouchMove);
  }, []);

  return (
    <div
      ref={dial}
      className="rr-dial"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onClickCapture={(e) => {
        // Letting go of a dragged ring over a stop must not also pick that stop. Keyboard clicks have no detail.
        if (justDragged.current && e.detail > 0) e.stopPropagation();
        justDragged.current = false;
      }}
    >
      <svg viewBox="0 0 600 600" aria-hidden="true">
        <circle className="rr-rim" cx="300" cy="300" r="297" />
        <circle className="rr-face" cx="300" cy="300" r="176" />
        <circle className="rr-hubdisc" cx="300" cy="300" r="68" />
      </svg>
      <Ring
        className="rr-ring-branch"
        name="Branch"
        radius={37}
        tickPath={OUTER_TICKS}
        value={shownBranch}
        stops={branchStops}
        angle={branchAngle}
        heldAt={held?.ring === "branch" ? held.angle : null}
        onPick={(id) => onPick(id, sem)}
      />
      <Ring
        className="rr-ring-sem"
        name="Semester"
        radius={19.2}
        tickPath={INNER_TICKS}
        value={shownSem}
        stops={SEM_STOPS}
        angle={semAngle}
        heldAt={held?.ring === "sem" ? held.angle : null}
        onPick={(n) => onPick(branchId, Number(n))}
      />
      <div className="rr-hub" aria-hidden="true">{branchStops.find((s) => s.key === shownBranch)?.text}<br />{shownSem}</div>
      <div className="rr-arrow" aria-hidden="true" />
    </div>
  );
}

/** The dial as a small picture, for the top of branch and subject pages. Hidden on phones. */
export function DialMark({ branch, sem }: { branch: string; sem?: number | string | null }) {
  return (
    <svg className="rr-mark rr-noprint" viewBox="0 0 600 600" aria-hidden="true">
      <circle className="rr-rim" cx="300" cy="300" r="295" />
      <path d={MARK_TICKS} />
      <circle className="rr-hubdisc" cx="300" cy="300" r="190" />
      <text x="300" y={sem ? 292 : 328}>{branch}</text>
      {sem ? <text x="300" y="390">{sem}</text> : null}
    </svg>
  );
}
