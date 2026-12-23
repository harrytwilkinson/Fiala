import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { Icon } from "./Icon";
import { parseDecimal } from "../lib/decimal";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/** Mechanical-counter readout: each digit sits in its own window and rolls to the next value. */
export function Odometer({ value, label }: { value: string; label: string }) {
  const chars = value.padStart(3, " ").split("");
  return (
    <span className="odo" role="img" aria-label={label}>
      {chars.map((ch, i) =>
        /\d| /.test(ch) ? (
          <span key={i} className={ch === " " ? "odo-d blank" : "odo-d"}>
            <span className="odo-strip" style={{ transform: `translateY(-${(ch === " " ? 0 : Number(ch)) * 10}%)` }}>
              {DIGITS.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </span>
          </span>
        ) : (
          <span key={i} className="odo-sep">
            {ch}
          </span>
        ),
      )}
    </span>
  );
}

interface WheelProps {
  value: number;
  step: number;
  min: number;
  label: string;
  onChange: (value: number) => void;
}

const PX_PER_STEP = 7;
/** How far a finger moves, in px, before it counts as a drag or a scroll rather than a tap. */
export const TOUCH_SLOP = 6;

/** Knurled thumbwheel: drag sideways (or use the arrow keys) to nudge a number up or down in fixed steps. */
export function Thumbwheel({ value, step, min, label, onChange }: WheelProps) {
  const drag = useRef<{ x: number; y: number; base: number; live: boolean } | null>(null);
  const snap = (v: number) => Math.max(min, Math.round(v / step) * step);
  const safe = Number.isFinite(value) ? value : min;
  return (
    <div
      className="wheel"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuenow={safe}
      style={{ ["--off" as string]: `${(safe / step) * PX_PER_STEP}px` }}
      onPointerDown={(e: PointerEvent<HTMLDivElement>) => {
        if (!e.isPrimary) return;
        const live = e.pointerType === "mouse"; // a finger may only be starting to scroll the page
        if (live) e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, y: e.clientY, base: safe, live };
      }}
      onPointerMove={(e: PointerEvent<HTMLDivElement>) => {
        if (!drag.current || !e.isPrimary) return;
        if (!drag.current.live) {
          const dx = Math.abs(e.clientX - drag.current.x);
          const dy = Math.abs(e.clientY - drag.current.y);
          if (Math.max(dx, dy) < TOUCH_SLOP) return;
          if (dx <= dy) return void (drag.current = null); // moving up or down the page: leave the dose alone
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current.live = true;
        }
        const next = snap(drag.current.base + ((e.clientX - drag.current.x) / PX_PER_STEP) * step);
        if (next !== safe) onChange(next);
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => {
        const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
        if (d === undefined) return;
        e.preventDefault();
        onChange(snap(safe + d * step));
      }}
    >
      <i className="wheel-ribs" />
      <i className="wheel-shade" />
      <i className="wheel-index" />
    </div>
  );
}

interface StepperProps {
  label: string;
  unit: string;
  /** The field's text, so anything can still be typed in. */
  value: string;
  onChange: (value: string) => void;
  /** Fixed stops to step through (e.g. common vial sizes); otherwise `step` is added or taken away. */
  presets?: number[];
  step?: number;
  min?: number;
  invalid?: boolean;
}

/** A number you can type or nudge with round minus and plus buttons. */
export function Stepper({ label, unit, value, onChange, presets, step = 1, min = 0, invalid }: StepperProps) {
  const n = parseDecimal(value);
  const move = (dir: 1 | -1) => {
    const from = Number.isFinite(n) ? n : min;
    let next: number;
    if (presets) next = dir > 0 ? (presets.find((p) => p > from + 1e-9) ?? from) : ([...presets].reverse().find((p) => p < from - 1e-9) ?? from);
    else next = Math.max(min, Math.round((from + dir * step) / step) * step);
    onChange(String(Math.round(next * 100) / 100));
  };
  return (
    <div className="stepper">
      <span className="cal-label">{label}</span>
      <div>
        <button type="button" onClick={() => move(-1)} aria-label={`Less: ${label}`}>
          <Icon name="minus" />
        </button>
        <span className="val">
          <input inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} aria-label={`${label} (${unit})`} aria-invalid={invalid} />
          <i>{unit}</i>
        </span>
        <button type="button" onClick={() => move(1)} aria-label={`More: ${label}`}>
          <Icon name="plus" />
        </button>
      </div>
    </div>
  );
}
