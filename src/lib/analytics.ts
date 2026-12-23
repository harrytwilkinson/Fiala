import { ANALYTICS_TOKEN, SITE_URL } from "./site";

/**
 * Cookie-free Cloudflare page counts (see src/site/help/privacy.html). Only ever on the live website, so never in the
 * phone apps, which load the same pages from the phone. Never sends anything from the log.
 */
export function startAnalytics() {
  if (!ANALYTICS_TOKEN || location.origin !== SITE_URL) return;
  const s = document.createElement("script");
  s.defer = true;
  s.src = "https://static.cloudflareinsights.com/beacon.min.js";
  s.dataset.cfBeacon = JSON.stringify({ token: ANALYTICS_TOKEN });
  document.head.appendChild(s);
}
