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
