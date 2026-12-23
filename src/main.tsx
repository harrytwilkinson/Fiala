import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { startReminderSync } from "./lib/nativeReminders";
import { isNative } from "./lib/platform";
import { preloadScreens, whenIdle } from "./lib/screens";
import { ANALYTICS_TOKEN } from "./lib/site";
import { applyTheme, currentTheme } from "./lib/theme";
// Fonts ship with the app (no third-party font requests), so they work offline and keep visits private.
import "@fontsource-variable/jost";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-500.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "./styles.css";

if (currentTheme() !== "system") applyTheme(currentTheme());

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if (isNative) {
  // The app shell serves files locally, so no service worker; keep reminders in sync instead.
  startReminderSync();
} else if (import.meta.env.PROD) {
  startAnalytics();
}

if (import.meta.env.PROD) {
  window.addEventListener("load", () => {
    // Only in production builds: a service worker in dev would cache stale modules.
    const offline = !isNative && "serviceWorker" in navigator;
    if (offline) {
      navigator.serviceWorker.register("./sw.js").catch(() => {
        // Offline support is a nice-to-have; the app works without it.
      });
    }
    whenIdle(async () => {
      await preloadScreens();
      if (!offline) return;
      // The service worker only sees requests made after it starts, so on a first visit hand it everything
      // already downloaded. Without this, the app wouldn't open offline until the second visit.
      const { active } = await navigator.serviceWorker.ready;
      const urls = performance.getEntriesByType("resource").map((r) => r.name);
      active?.postMessage({ type: "save", urls: urls.filter((u) => u.startsWith(new URL("./assets/", location.href).href)) });
    });
  });
}

/** Cookie-free Cloudflare page counts, website only (see privacy.html). Never sends anything from the log. */
function startAnalytics() {
  if (!ANALYTICS_TOKEN) return;
  const s = document.createElement("script");
  s.defer = true;
  s.src = "https://static.cloudflareinsights.com/beacon.min.js";
  s.dataset.cfBeacon = JSON.stringify({ token: ANALYTICS_TOKEN });
  document.head.appendChild(s);
}
