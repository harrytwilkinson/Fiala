// Site-wide settings shared by the app and the website's pages (src/site/pages.tsx).

/** The public website; used for canonical links, the sitemap and share links. */
export const SITE_URL = "https://getfiala.com";

/** Tip jar (e.g. a Ko-fi page). Leave empty to hide every "Support Fiala" link. */
export const SUPPORT_URL = "https://buymeacoffee.com/htwilkinson";

/** Picture shown when a Fiala link is shared (1200×630, from scripts/og-image.html). */
export const SHARE_IMAGE = `${SITE_URL}/og-image.png`;

/**
 * Cloudflare Web Analytics site token: cookie-free, anonymous page counts for the
 * website only (never the native apps). Not secret. Leave empty to turn it off.
 */
export const ANALYTICS_TOKEN: string = "";

/** Public, search-friendly page for a peptide. */
export const peptidePageUrl = (id: string) => `${SITE_URL}/peptides/${id}/`;

/** Public, search-friendly mixing guide for one peptide and vial size. */
export const vialGuidePageUrl = (id: string) => `${SITE_URL}/vial-guides/${id}/`;

/** Public, search-friendly page for a stack or blend. */
export const stackPageUrl = (id: string) => `${SITE_URL}/stacks/${id}/`;

export interface PlusOffer {
  /** Must match what the Stripe Payment Link charges. */
  price: string;
  /** Stripe Payment Link. Set its "After payment" redirect to https://getfiala.com/#/plus?session_id={CHECKOUT_SESSION_ID} */
  checkoutUrl: string;
  /** That Payment Link's id (plink_…). Must also be in worker/wrangler.toml, or buyers pay and Plus doesn't unlock. */
  paymentLinkId: string;
  /** Last day of this price (YYYY-MM-DD). The next offer takes over the day after. */
  until?: string;
}

/**
 * The public half of the key Fiala Plus unlock codes are signed with. Not secret: it can check a code but not make one.
 * The other half comes from PLUS_SIGNING_SECRET, which only the unlock service has (worker.yml checks that they match).
 * Changing it would stop every code already sold from working.
 */
export const PLUS_KEY = "bd998fb5afd1f4d5b896d45e4b7d134a53b776a5b9337dba11dd41aede0a5f88";

/**
 * What Fiala Plus costs, in order. The last offer has no end date. An empty checkoutUrl shows Plus as "coming soon".
 */
export const PLUS_OFFERS: PlusOffer[] = [
  { price: "£19.99", checkoutUrl: "https://buy.stripe.com/cNieVcfBOaVbeUqeHY9bO03", paymentLinkId: "plink_1UpoOjBgMDUpX9F0v8kQZvfL", until: "2027-02-28" },
  { price: "£29.99", checkoutUrl: "https://buy.stripe.com/9B69AS1KY8N327E57o9bO04", paymentLinkId: "plink_1UpoOmBgMDUpX9F0aYOwclsY" },
];
