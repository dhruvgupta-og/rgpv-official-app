import React, { useRef } from "react";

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

function Ring({ className, name, stops, value, radius, tickPath, onPick }: {
  className: string;
  name: string;
  stops: Stop[];
  value: string;
  radius: number;
  tickPath: string;
  onPick: (key: string) => void;
}) {
  const step = 360 / Math.max(stops.length, 1);
  const selected = Math.max(stops.findIndex((s) => s.key === value), 0);
  // Keep adding to the last angle, so the ring always takes the short way round.
  const angle = useRef<number | null>(null);
  const target = -selected * step;
  const now = angle.current ?? target;
  angle.current = now + ((((target - now) % 360) + 540) % 360) - 180;

  return (
    <div
      role="group"
      aria-label={name}
      className={`rr-ring ${className}`}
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

/** Two rings that turn the chosen branch and semester to the arrow on the right. */
export function Dial({ branches, branchId, sem, onPick }: {
  branches: { id: string; shortName: string; name: string }[];
  branchId: string;
  sem: number;
  onPick: (branchId: string, sem: number) => void;
}) {
  const branch = branches.find((b) => b.id === branchId);
  return (
    <div className="rr-dial">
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
        value={branchId}
        stops={branches.map((b) => ({ key: b.id, text: b.shortName, label: b.name }))}
        onPick={(id) => onPick(id, sem)}
      />
      <Ring
        className="rr-ring-sem"
        name="Semester"
        radius={19.2}
        tickPath={INNER_TICKS}
        value={String(sem)}
        stops={SEMESTERS.map((n) => ({ key: String(n), text: String(n), label: `Semester ${n}` }))}
        onPick={(n) => onPick(branchId, Number(n))}
      />
      <div className="rr-hub" aria-hidden="true">{branch?.shortName}<br />{sem}</div>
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
