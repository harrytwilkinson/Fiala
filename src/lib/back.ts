import type { Route } from "./router";

// What Android's Back button or gesture does. Without this it closes the app from every screen.
// lib/phone.ts connects it to the phone; it's kept apart so it can be tested without one.

/** "leave" puts Fiala in the background, "previous" is the screen before this one. */
export type BackStep = "leave" | "previous" | "today" | "handled";

let open: (() => boolean) | null = null;

/**
 * Something open over the screen, such as the welcome tour, takes Back first. Its handler returns true once it has
 * dealt with it, or false to leave the app. Returns the function that hands Back to the screens again.
 */
export function takeBack(handler: () => boolean): () => void {
  open = handler;
  return () => {
    if (open === handler) open = null;
  };
}

export function backStep(route: Route, canGoBack: boolean): BackStep {
  if (open) return open() ? "handled" : "leave";
  if (route.path.length === 0) return "leave";
  return canGoBack ? "previous" : "today";
}
