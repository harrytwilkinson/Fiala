import type { ReactNode } from "react";
import { Icon } from "./Icon";

/** Page heading: a small engraved label over a thin display title, with an optional control on the right. */
export function Head({ label, title, children }: { label: string; title: string; children?: ReactNode }) {
  return (
    <header className="cal-head">
      <div>
        <span className="cal-label">{label}</span>
        <h1>{title}</h1>
      </div>
      {children}
    </header>
  );
}

/** Heading for screens reached from another one: a back link, an optional label on the right, then the title. */
export function BackHead({ href, back, title, label, className }: { href: string; back: string; title: ReactNode; label?: string; className?: string }) {
  return (
    <header className={className ? `back-head ${className}` : "back-head"}>
      <div>
        <a className="pep-back" href={href}>
          <Icon name="back" />
          {back}
        </a>
        {label && <span className="cal-label">{label}</span>}
      </div>
      <h1>{title}</h1>
    </header>
  );
}

/** Section with an engraved label, a hairline rule and an optional note or control on the right. `panel` puts the content on a raised panel. */
export function Sec({ title, right, children, className, panel }: { title: ReactNode; right?: ReactNode; children: ReactNode; className?: string; panel?: boolean }) {
  return (
    <section className={className ? `cal-sec ${className}` : "cal-sec"}>
      <div className="cal-sec-h">
        <h2>{title}</h2>
        <i aria-hidden />
        {right}
      </div>
      {panel ? <div className="panel">{children}</div> : children}
    </section>
  );
}

/** Three (or so) figures side by side in one panel. */
export function Figures({ items }: { items: { label: string; value: ReactNode; unit?: string }[] }) {
  return (
    <dl className="stats three" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((i) => (
        <div key={i.label}>
          <dt>{i.label}</dt>
          <dd>
            {i.value}
            {i.unit && <i>{i.unit}</i>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** A small 24-hour dial (noon at the top, like the one on Today) with one marker. */
export function MiniDial({ hour, muted }: { hour: number; muted?: boolean }) {
  const at = (r: number, deg: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return [27 + r * Math.cos(a), 27 + r * Math.sin(a)];
  };
  const deg = ((hour - 12) / 24) * 360;
  const [hx, hy] = at(15, deg);
  return (
    <svg viewBox="0 0 54 54" className={muted ? "mini-dial muted" : "mini-dial"} aria-hidden="true">
      <circle cx="27" cy="27" r="25.5" className="mini-face" />
      {Array.from({ length: 24 }, (_, i) => {
        const [x1, y1] = at(i % 6 === 0 ? 18.5 : 20.5, i * 15);
        const [x2, y2] = at(22.5, i * 15);
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} className={i % 6 === 0 ? "mini-tick major" : "mini-tick"} />;
      })}
      <line x1="27" y1="27" x2={hx} y2={hy} className="mini-hand" />
      <rect x="25" y="6" width="4" height="8" rx="2" transform={`rotate(${deg} 27 27)`} className="mini-baton" />
      <circle cx="27" cy="27" r="2" className="mini-pin" />
    </svg>
  );
}

/** The Fiala vial, drawn as a line mark. */
export function VialMark() {
  return (
    <svg viewBox="0 0 16 22" className="vial-mark" aria-hidden="true">
      <path className="lq" d="M3 13.5h10V18a2.5 2.5 0 0 1-2.5 2.5h-5A2.5 2.5 0 0 1 3 18z" />
      <rect x="4.5" y="1" width="7" height="3.2" rx="1" />
      <path d="M5.7 4.2v2.3M10.3 4.2v2.3" />
      <rect x="2.5" y="6.5" width="11" height="14.5" rx="3" />
    </svg>
  );
}

const pt = (c: number, r: number, deg: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return `${(c + r * Math.cos(a)).toFixed(2)} ${(c + r * Math.sin(a)).toFixed(2)}`;
};

/** Power-reserve style gauge: an arc and needle showing how much of a vial is left. */
export function ReserveGauge({ fraction, low }: { fraction: number; low?: boolean }) {
  const c = 27;
  const r = 21;
  const f = Math.min(1, Math.max(0, fraction));
  const end = -130 + 260 * f;
  return (
    <svg viewBox="0 0 54 54" className="reserve-gauge" aria-hidden="true">
      <path d={`M${pt(c, r, -130)} A${r} ${r} 0 1 1 ${pt(c, r, 130)}`} className="rv-track" />
      {f > 0 && <path d={`M${pt(c, r, -130)} A${r} ${r} 0 ${end + 130 > 180 ? 1 : 0} 1 ${pt(c, r, end)}`} className={low ? "rv-arc low" : "rv-arc"} />}
      {Array.from({ length: 11 }, (_, i) => {
        const d = -130 + 26 * i;
        return <path key={i} d={`M${pt(c, r + 1.5, d)} L${pt(c, r + (i % 5 === 0 ? 5 : 3.5), d)}`} className="rv-tick" />;
      })}
      <path d={`M${c} ${c} L${pt(c, r - 3, end)}`} className="rv-needle" />
      <circle cx={c} cy={c} r="2.2" className="rv-cap" />
    </svg>
  );
}

/** A row of buttons where one is always chosen. */
export function Segmented<T extends string>({ label, value, options, onChange, wide }: { label: string; value: T; options: [T, string][]; onChange: (value: T) => void; wide?: boolean }) {
  return (
    <div className={wide ? "segmented wide-buttons" : "segmented"} role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button type="button" key={v} className={v === value ? "active" : ""} aria-pressed={v === value} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  );
}
