import { href } from "../lib/router";
import { Icon, type IconName } from "./Icon";

const TABS = ([
  { path: "", label: "Today", icon: "dial" },
  { path: "library", label: "Library", icon: "library" },
  { path: "calculator", label: "Convert", icon: "syringe" },
  { path: "news", label: "News", icon: "news" },
  { path: "tracker", label: "Track", icon: "pulse" },
] satisfies { path: string; label: string; icon: IconName }[]).filter((t) => t.path !== "calculator" || __CONVERTER__);

/** The main tabs, fixed to the bottom of the app and of the website's pages. */
export function TabBar({ active, inert }: { active?: string; inert?: boolean }) {
  return (
    <nav className="tabbar no-print" aria-label="Main" inert={inert}>
      {TABS.map((t) => (
        <a key={t.path} href={href(t.path)} className={active === t.path ? "active" : ""} aria-current={active === t.path ? "page" : undefined}>
          <Icon name={t.icon} />
          {t.label}
        </a>
      ))}
    </nav>
  );
}
