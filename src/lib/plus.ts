import { useSyncExternalStore } from "react";
import { localDateKey } from "./dates";
import { isNative } from "./platform";
import { verifyCode, type PlusClaim } from "./plusToken";
import { PLUS_OFFERS, type PlusOffer } from "./site";

// Fiala Plus unlock. Bought on Stripe Checkout, which sends the buyer back to
// #/plus?session_id=… . The app swaps that for a signed unlock code from the
// Fiala unlock service (worker/), then keeps Plus unlocked offline for good:
// the code is checked on the device against the public key built into the app.

/** Ed25519 public key for unlock codes, injected at build time (see scripts/plus-public-key.ts). */
export const PLUS_PUBLIC_KEY: string = import.meta.env.VITE_PLUS_PUBLIC_KEY ?? "";
export const CLAIM_URL = "https://plus.getfiala.com/claim";
const KEY = "fiala:plus:v2";

export interface PlusLicence {
  code: string;
  claim: PlusClaim;
  unlockedAt: string;
}

function read(): PlusLicence | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    const claim = raw && typeof raw.code === "string" ? verifyCode(raw.code, PLUS_PUBLIC_KEY) : null;
    return claim ? { code: raw.code, claim, unlockedAt: String(raw.unlockedAt ?? "") } : null;
  } catch {
    return null;
  }
}

// Marked pure so builds without Plus (see __PLUS__) drop this file completely.
let licence = /* @__PURE__ */ read();
const listeners = /* @__PURE__ */ new Set<() => void>();

function save(next: PlusLicence | null) {
  licence = next;
  try {
    if (next) localStorage.setItem(KEY, JSON.stringify({ code: next.code, unlockedAt: next.unlockedAt }));
    else localStorage.removeItem(KEY);
  } catch {
    // Storage blocked: the unlock lasts for this session.
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The bought licence, if there is one. A free trial isn't a licence: see usePlusAccess. */
export function usePlus(): PlusLicence | null {
  return useSyncExternalStore(subscribe, () => licence);
}

export const hasPlus = () => licence !== null;

/** Today's price, and the one that follows it if this one has an end date. */
export function currentOffer(today = localDateKey(), offers: PlusOffer[] = PLUS_OFFERS): { offer: PlusOffer; next?: PlusOffer } {
  const i = offers.findIndex((o) => !o.until || today <= o.until);
  const at = i === -1 ? offers.length - 1 : i;
  return { offer: offers[at], next: offers[at].until ? offers[at + 1] : undefined };
}

/** Plus can be bought only once checkout and the public key are both set up. */
export const plusAvailable = () => currentOffer().offer.checkoutUrl !== "" && PLUS_PUBLIC_KEY !== "";

// ---- Free trial: once per device, no card or account. It starts when asked for, not on the first visit, because
// reports and curves have nothing to show until some doses are logged.

export const TRIAL_DAYS = 14;
const TRIAL_KEY = "fiala:plus-trial:v1";
const DAY_MS = 86_400_000;

function readTrial(): number | null {
  try {
    const t = Date.parse(localStorage.getItem(TRIAL_KEY) ?? "");
    return Number.isFinite(t) ? t : null;
  } catch {
    return null;
  }
}

let trialStart = /* @__PURE__ */ readTrial();

/** Time left on a trial, or null once it's over. */
export function trialLeft(start: number, now = Date.now()): { daysLeft: number; endsAt: Date } | null {
  const end = start + TRIAL_DAYS * DAY_MS;
  if (now >= end) return null;
  return { daysLeft: Math.min(TRIAL_DAYS, Math.ceil((end - now) / DAY_MS)), endsAt: new Date(end) };
}

/** The phone apps can't sell Plus yet, so a trial there would lead nowhere. */
const trialOffered = () => !isNative && plusAvailable();

export function startTrial() {
  if (trialStart !== null || licence || !trialOffered()) return;
  trialStart = Date.now();
  try {
    localStorage.setItem(TRIAL_KEY, new Date(trialStart).toISOString());
  } catch {
    // Storage blocked: the trial lasts for this session.
  }
  listeners.forEach((l) => l());
}

export type PlusAccess =
  | { state: "owned" }
  | { state: "trial"; daysLeft: number; endsAt: Date }
  | { state: "locked"; canTry: boolean; trialEnded: boolean };

/** Whether Plus features are open on this device, and why. */
export function usePlusAccess(): PlusAccess {
  const owned = usePlus();
  const start = useSyncExternalStore(subscribe, () => trialStart);
  if (owned) return { state: "owned" };
  const left = start === null ? null : trialLeft(start);
  if (left) return { state: "trial", ...left };
  return { state: "locked", canTry: start === null && trialOffered(), trialEnded: start !== null };
}

export class LicenceError extends Error {}

// ---- A purchase that hasn't unlocked yet. Its reference is kept on this device until it has, so a dropped
// connection can't leave someone who has paid with nothing but a Buy button.

const PENDING_KEY = "fiala:plus-pending:v1";
/** Long enough for a slow phone connection; without a limit, a service that never answers would look busy forever. */
const CLAIM_TIMEOUT_MS = 15_000;

function readPending(): string | null {
  try {
    return localStorage.getItem(PENDING_KEY);
  } catch {
    return null;
  }
}

let pending = /* @__PURE__ */ readPending();

/** Returns false if the device couldn't store it, in which case it only lasts for this visit. */
function setPending(sessionId: string | null): boolean {
  pending = sessionId;
  let stored = true;
  try {
    if (sessionId) localStorage.setItem(PENDING_KEY, sessionId);
    else localStorage.removeItem(PENDING_KEY);
  } catch {
    stored = false;
  }
  listeners.forEach((l) => l());
  return stored;
}

/** The checkout reference of a purchase still waiting to unlock, if there is one. */
export function usePendingPurchase(): string | null {
  return useSyncExternalStore(subscribe, () => pending);
}

/** Keep the reference from Stripe's redirect. True once it's safe to drop it from the address. */
export const rememberPurchase = (sessionId: string) => licence !== null || setPending(sessionId);

/** For someone who never finished paying. */
export const forgetPurchase = () => void setPending(null);

/** Try again to unlock a purchase left over from an earlier visit. Quiet if it still can't. */
export async function resumePurchase(): Promise<void> {
  if (!pending || licence) return;
  await claimPurchase(pending).catch(() => {});
}

/** Unlock with a code (pasted, or returned by the unlock service). */
export function unlockWithCode(code: string): PlusLicence {
  const claim = verifyCode(code, PLUS_PUBLIC_KEY);
  if (!claim) throw new LicenceError("That unlock code isn't valid. Copy the whole code, starting with FIALA1.");
  const next = { code: code.trim().replace(/\s+/g, ""), claim, unlockedAt: new Date().toISOString() };
  save(next);
  if (pending) setPending(null);
  return next;
}

const CLAIM_ERRORS: Record<string, string> = {
  unpaid: "That payment hasn't completed yet. If you've just paid, wait a moment and try again.",
  unknown_session: "We couldn't find that purchase. If you were charged, email support@getfiala.com.",
  wrong_product: "That purchase isn't for Fiala Plus.",
  bad_session: "That link isn't a valid purchase link.",
};

/** Answers that asking again won't change. */
const FINAL_ERRORS = new Set(["wrong_product", "bad_session"]);

let claiming: { sessionId: string; result: Promise<PlusLicence> } | null = null;

/** Turn a Stripe Checkout session id (from the post-payment redirect) into an unlock. Asking twice at once asks once. */
export function claimPurchase(sessionId: string, fetchImpl: typeof fetch = fetch): Promise<PlusLicence> {
  if (claiming?.sessionId === sessionId) return claiming.result;
  const result = claim(sessionId, fetchImpl).finally(() => {
    claiming = null;
  });
  claiming = { sessionId, result };
  return result;
}

async function claim(sessionId: string, fetchImpl: typeof fetch): Promise<PlusLicence> {
  setPending(sessionId);
  const giveUp = new AbortController();
  const timer = setTimeout(() => giveUp.abort(), CLAIM_TIMEOUT_MS);
  let ok: boolean;
  let body: { code?: string; error?: string };
  try {
    const res = await fetchImpl(`${CLAIM_URL}?session_id=${encodeURIComponent(sessionId)}`, { signal: giveUp.signal });
    ok = res.ok;
    body = await res.json().catch((err) => {
      if (giveUp.signal.aborted) throw err;
      return {};
    });
  } catch {
    throw new LicenceError("Couldn't reach the unlock service. Check your connection, then try again.");
  } finally {
    clearTimeout(timer);
  }
  if (ok && body.code) return unlockWithCode(body.code);
  if (FINAL_ERRORS.has(body.error ?? "")) setPending(null);
  throw new LicenceError(CLAIM_ERRORS[body.error ?? ""] ?? "The unlock service had a problem. Please try again in a few minutes.");
}

/** Forget the unlock on this device (the code still works elsewhere). */
export const removePlus = () => save(null);
