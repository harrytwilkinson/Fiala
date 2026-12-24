// Screens that load on demand, and what happens when one can't.
//
// A screen's file can go missing for two reasons: there's no connection, or a new version was released while
// this tab was open and the old file is gone. For the second, reloading once picks up the new version.

import { Component, lazy, type ComponentType, type ReactNode } from "react";

const RELOADED_KEY = "fiala:reloaded:v1";
const RELOAD_GAP_MS = 30_000;

const loaders: (() => Promise<unknown>)[] = [];

/** Reloads the page to pick up a new version, unless that was just tried. Returns whether it is reloading. */
function reloadForNewVersion(): boolean {
  if (!navigator.onLine) return false;
  try {
    if (Date.now() - Number(sessionStorage.getItem(RELOADED_KEY) ?? 0) < RELOAD_GAP_MS) return false;
    sessionStorage.setItem(RELOADED_KEY, String(Date.now()));
  } catch {
    return false; // without storage there's no way to stop a reload loop
  }
  window.location.reload();
  return true;
}

/** A screen kept out of the first download. */
export function lazyScreen<P>(load: () => Promise<ComponentType<P>>) {
  loaders.push(load);
  return lazy(async () => {
    try {
      return { default: await load() };
    } catch (error) {
      if (reloadForNewVersion()) return new Promise<never>(() => {}); // the page is about to go away
      throw error;
    }
  });
}

/** Downloads the remaining screens in the background, so they open instantly and work offline. */
export async function preloadScreens(): Promise<void> {
  await Promise.allSettled(loaders.map((load) => load()));
}

/** Runs once the first screen is done and the browser has a quiet moment. */
export function whenIdle(run: () => void) {
  if ("requestIdleCallback" in window) window.requestIdleCallback(run, { timeout: 4000 });
  else setTimeout(run, 1500); // Safari
}

/** Keeps the rest of the app usable when one screen fails. Give it a key per route so moving on clears it. */
export class ScreenBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section className="card" role="alert">
        <h1>This screen couldn't open</h1>
        <p>{navigator.onLine ? "Something went wrong while opening it." : "You're offline, and this screen hasn't been saved on this device yet."} Your log hasn't been changed.</p>
        <button type="button" className="button" onClick={() => window.location.reload()}>
          Try again
        </button>
        {navigator.onLine && (
          <a className="button secondary" href="#/backup">
            Save a backup
          </a>
        )}
      </section>
    );
  }
}
