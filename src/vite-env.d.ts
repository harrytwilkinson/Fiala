/// <reference types="vite/client" />

/** The plain unit converter. False only in the fallback build (`vite build --mode no-converter`). */
declare const __CONVERTER__: boolean;

/**
 * Tools tied to named drugs (vial guides, mixing guide, blend converter, dose steps) and the website's own pages.
 * False in both app store builds (`--mode store` and `--mode no-converter`).
 */
declare const __FULL__: boolean;

/**
 * Fiala Plus: its screens, unlock codes and every mention of it. False in both app store builds, because Apple and
 * Google don't allow unlocking features with a code or a payment made elsewhere.
 */
declare const __PLUS__: boolean;

interface ImportMetaEnv {
  /** Fiala Plus unlock-code public key (hex), set at build time. */
  readonly VITE_PLUS_PUBLIC_KEY?: string;
}
