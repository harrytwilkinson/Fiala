import type { ReactNode } from "react";

/** Cautions under a converter. The wrapper is always on the page, so screen readers announce a new one. */
export function Warnings({ items }: { items: ReactNode[] }) {
  return (
    <div role="status" className="slot">
      {items.length > 0 && (
        <ul className="warnings">
          {items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** What to do after taking too much. Shown wherever someone works out or logs a dose. */
export function TooMuch() {
  return (
    <p className="cal-fine">
      <strong>Taken too much?</strong> Contact a doctor, a poison helpline or your emergency number now, even if you feel fine.
    </p>
  );
}
