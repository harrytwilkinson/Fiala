import { useSyncExternalStore } from "react";
import { addDays, daysBetween, localDateKey } from "./dates";
import { isNative } from "./platform";
import { verifyCode, type PlusClaim } from "./plusToken";
import { PLUS_KEY, PLUS_OFFERS, type PlusOffer } from "./site";

// Fiala Plus unlock. Bought on Stripe Checkout, which sends the buyer back to
// #/plus?session_id=… . The app swaps that for a signed unlock code from the
// Fiala unlock service (worker/), then keeps Plus unlocked offline for good:
// the code is checked on the device against the public key built into the app.

/** Checks unlock codes. VITE_PLUS_PUBLIC_KEY swaps in another key for testing. */
export const PLUS_PUBLIC_KEY: string = import.meta.env.VITE_PLUS_PUBLIC_KEY ?? PLUS_KEY;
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

/**
 * Another tab bought Plus, started the trial or removed the code. Only what changed is read again: this tab may hold an
 * unlock that the browser wouldn't store. (No key means everything was cleared.)
 */
function readAgain({ key }: StorageEvent) {
  if (key === KEY || key === null) licence = read();
  if (key === TRIAL_KEY) trialStart ??= readTrial();
  if (key === PENDING_KEY || key === null) pending = readPending();
  listeners.forEach((l) => l());
}

export const subscribe = (l: () => void) => {
  if (listeners.size === 0) window.addEventListener("storage", readAgain);
  listeners.add(l);
  return () => {
    listeners.delete(l);
    if (listeners.size === 0) window.removeEventListener("storage", readAgain);
  };
};

/** The bought licence, if there is one. A free trial isn't a licence: see usePlusAccess. */
export function usePlus(): PlusLicence | null {
  return useSyncExternalStore(subscribe, () => licence, () => licence);
}

export const hasPlus = () => licence !== null;

/** False where the browser wouldn't store the unlock: it's gone at the next visit unless the code is kept. */
export function plusIsSaved(): boolean {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}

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

function readTrial(): number | null {
  try {
    const t = Date.parse(localStorage.getItem(TRIAL_KEY) ?? "");
    return Number.isFinite(t) ? t : null;
  } catch {
    return null;
  }
}

let trialStart = /* @__PURE__ */ readTrial();

/** Time left on a trial, or null once it's over. It lasts to the end of its last day, so "open until 6 January" is true all day. */
export function trialLeft(start: number, now = Date.now()): { daysLeft: number; lastDay: string } | null {
  const lastDay = addDays(localDateKey(new Date(start)), TRIAL_DAYS);
  const daysLeft = daysBetween(localDateKey(new Date(now)), lastDay) + 1;
  return daysLeft > 0 ? { daysLeft: Math.min(TRIAL_DAYS, daysLeft), lastDay } : null;
}

/** The phone apps can't sell Plus yet, so a trial there would lead nowhere. */
const trialOffered = () => !isNative && plusAvailable();

export function startTrial() {
  trialStart ??= readTrial(); // it may have been started in another tab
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
  | { state: "trial"; daysLeft: number; lastDay: string }
  | { state: "locked"; canTry: boolean; trialEnded: boolean };

/** Whether Plus features are open on this device, and why. */
export function usePlusAccess(): PlusAccess {
  const owned = usePlus();
  const start = useSyncExternalStore(subscribe, () => trialStart, () => trialStart);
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
  return useSyncExternalStore(subscribe, () => pending, () => pending);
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

/**
 * Finds the unlock code in whatever was pasted: the whole email it came in, a quoted reply, or a code split over lines.
 * The last part is always 86 characters (an Ed25519 signature), which is how it's told apart from text after it.
 */
export function findCode(pasted: string): string {
  const joined = pasted.replace(/[\s>\u200b-\u200d\u2060\ufeff]+/g, "");
  return /FIALA1\.[\w-]+\.[\w-]{86}/.exec(joined)?.[0] ?? joined;
}

/** Unlock with a code (pasted, or returned by the unlock service). */
export function unlockWithCode(pasted: string): PlusLicence {
  const code = findCode(pasted);
  const claim = verifyCode(code, PLUS_PUBLIC_KEY);
  if (!claim) throw new LicenceError("That unlock code isn't valid. Copy the whole code, starting with FIALA1.");
  const next = { code, claim, unlockedAt: new Date().toISOString() };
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
