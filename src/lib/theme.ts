import { useSyncExternalStore } from "react";

// Light, dark or follow the phone. The stylesheet's dark colours live in "prefers-color-scheme" media
// queries, so choosing a theme switches those queries on or off rather than keeping a second copy of them.

export type Theme = "system" | "light" | "dark";

const KEY = "fiala:theme:v1"; // also read by the inline script in index.html
const BROWSER_BAR = { light: "#e4e9e8", dark: "#070b0c" };

/** What a media query should become under a chosen theme, or null when it isn't about the colour scheme. */
export function forcedMedia(original: string, theme: Theme): string | null {
  const scheme = /prefers-color-scheme:\s*(dark|light)/.exec(original)?.[1];
  if (!scheme) return null;
  if (theme === "system") return original;
  return scheme === theme ? "all" : "not all";
}

const originals = new Map<MediaList, string>();

function eachMediaRule(rules: CSSRuleList, fn: (media: MediaList) => void) {
  for (const rule of rules) {
    if (rule instanceof CSSMediaRule) fn(rule.media);
    if ("cssRules" in rule) eachMediaRule((rule as CSSGroupingRule).cssRules, fn);
  }
}

export function applyTheme(theme: Theme) {
  for (const sheet of document.styleSheets) {
    try {
      eachMediaRule(sheet.cssRules, (media) => {
        const original = originals.get(media) ?? media.mediaText;
        const next = forcedMedia(original, theme);
        if (next === null) return;
        originals.set(media, original);
        media.mediaText = next;
      });
    } catch {
      // A stylesheet from another origin can't be read; none of ours are.
    }
  }
  document.documentElement.style.removeProperty("background");
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const own = meta.media.includes("dark") ? "dark" : "light";
    meta.content = BROWSER_BAR[theme === "system" ? own : theme];
  }
}

function read(): Theme {
  try {
    const raw = localStorage.getItem(KEY);
    return raw === "light" || raw === "dark" ? raw : "system";
  } catch {
    return "system";
  }
}

let theme = read();
const listeners = new Set<() => void>();

export const currentTheme = () => theme;

export function setTheme(next: Theme) {
  theme = next;
  try {
    if (next === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, next);
  } catch {
    // Storage blocked: the choice lasts for this visit.
  }
  applyTheme(next);
  listeners.forEach((l) => l());
}

export const onThemeChange = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useTheme = (): Theme => useSyncExternalStore(onThemeChange, currentTheme);
