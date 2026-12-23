// Reading numbers people type. Doses depend on these, so anything unclear is
// refused rather than guessed: parseFloat("2,5") is 2, which would quietly work
// out the wrong draw for anyone whose phone writes decimals with a comma.

/**
 * A plain number written with a decimal point or a decimal comma; NaN for anything else.
 * "1,000" is refused because it could mean one or one thousand; "0,125" can only be a decimal.
 */
export function parseAmount(text: string): number {
  const t = text.trim();
  if (!/^(\d+[.,]?\d*|[.,]\d+)$/.test(t)) return NaN;
  if (/^[1-9]\d{0,2},\d{3}$/.test(t)) return NaN;
  return Number(t.replace(",", "."));
}

/** A whole number such as days between doses; NaN for "3.5", which must not become 3. */
export function parseWhole(text: string): number {
  const t = text.trim();
  return /^\d+$/.test(t) ? Number(t) : NaN;
}

/** What to say when something was typed but can't be read as a number; undefined when it can, or when it's blank. */
export function amountProblem(text: string): string | undefined {
  if (!text.trim() || Number.isFinite(parseAmount(text))) return undefined;
  return `“${text.trim()}” isn't clear. Use digits only, like 2.5 or 1000.`;
}

/** Whether a move across the screen is a deliberate sideways drag rather than the start of a scroll. */
export function isSideways(dx: number, dy: number): boolean {
  return Math.abs(dx) >= 10 && Math.abs(dx) > Math.abs(dy) * 1.5;
}
