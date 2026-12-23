// Reads numbers people type. Much of the world writes 2.5 as "2,5", and phone keypads there only offer a
// comma, but parseFloat stops at the comma and would quietly turn a 2,5 mg dose into 2 mg.

/** Shown when a box holds something that can't be read as one clear number. */
export const UNREADABLE_NUMBER = "Type just the number, like 2.5 or 2,5, with no thousands separator.";

/**
 * A typed amount as a number, with a point or a comma for the decimals. Anything that isn't one clear number is
 * NaN rather than a guess, including "1,500", which could mean 1500 or 1.5.
 */
export function parseDecimal(text: string): number {
  const t = text.trim();
  if (!/^(\d+[.,]?\d*|[.,]\d+)$/.test(t) || /^[1-9]\d{0,2},\d{3}$/.test(t)) return NaN;
  return Number(t.replace(",", "."));
}

/** A typed count (days, say): digits only, so "3,5" is refused instead of being cut to 3. */
export function parseWhole(text: string): number {
  const t = text.trim();
  return /^\d+$/.test(t) ? Number(t) : NaN;
}

/** True when something has been typed but it isn't a number we can read. */
export const isUnreadable = (text: string): boolean => text.trim() !== "" && Number.isNaN(parseDecimal(text));
