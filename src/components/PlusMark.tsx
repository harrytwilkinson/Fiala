/**
 * The Fiala Plus mark: the amber hand from the vial icon, crossed by a second hand in the liquid's colour.
 * `large` adds the hub, which only reads from about 33px up; below that the hands are thicker instead.
 */
export function PlusMark({ large }: { large?: boolean }) {
  const width = large ? 11.5 : 16;
  return (
    <svg className={large ? "plus-mark large" : "plus-mark"} viewBox="0 0 100 100" strokeWidth={width} aria-hidden>
      <path className="plus-mark-lume" d={large ? "M50 11v27M50 62v27" : "M50 11v78"} />
      <path className="plus-mark-hand" d={large ? "M11 50h27M62 50h27" : "M11 50h78"} />
      {large && <circle className="plus-mark-hand" cx="50" cy="50" r="9.85" strokeWidth="9.3" />}
    </svg>
  );
}
