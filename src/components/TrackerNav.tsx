import { TRIAL_DAYS, usePlusAccess } from "../lib/plus";
import { href } from "../lib/router";
import { daysLeftText } from "./PlusGate";
import { PlusMark } from "./PlusMark";

const ITEMS = [
  { path: "tracker", label: "Doses" },
  { path: "tracker/vials", label: "Vials" },
  { path: "tracker/schedules", label: "Schedules" },
  { path: "tracker/body", label: "Body" },
  { path: "tracker/symptoms", label: "Effects" },
];

function PlusLink() {
  const plus = usePlusAccess();
  return (
    <a className="plus-link small" href={href("plus")}>
      <span className="plus-badge"><PlusMark />Plus</span>
      {plus.state === "trial" ? `Free trial · ${daysLeftText(plus.daysLeft)}` : plus.state === "locked" && plus.canTry ? `Reports, insights and more: ${TRIAL_DAYS} days free` : "Reports, insights, level curves"}
    </a>
  );
}

export function TrackerNav({ current }: { current: string }) {
  return (
    <>
    <nav className="segmented wide tracker-nav" aria-label="Tracker sections">
      {ITEMS.map((i) => (
        <a key={i.path} href={href(i.path)} className={current === i.path ? "active" : ""} aria-current={current === i.path ? "page" : undefined}>
          {i.label}
        </a>
      ))}
    </nav>
    {__PLUS__ && <PlusLink />}
    </>
  );
}
