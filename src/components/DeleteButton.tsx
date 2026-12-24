import { focusOn } from "../lib/focus";
import { Icon } from "./Icon";

interface Props {
  label: string;
  /** What to ask before deleting. */
  ask: string;
  onDelete: () => void;
}

/** The bin beside an entry. Afterwards focus moves to the next entry's bin, or to the page heading after the last. */
export function DeleteButton({ label, ask, onDelete }: Props) {
  return (
    <button
      type="button"
      className="log-del"
      aria-label={label}
      onClick={(e) => {
        if (!confirm(ask)) return;
        const bins = () => [...document.querySelectorAll("main .log-del")];
        const at = bins().indexOf(e.currentTarget);
        onDelete();
        requestAnimationFrame(() => {
          const left = bins();
          focusOn(left[Math.min(at, left.length - 1)] ?? document.querySelector("main h1"), { preventScroll: true });
        });
      }}
    >
      <Icon name="trash" />
    </button>
  );
}
