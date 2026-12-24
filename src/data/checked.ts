/**
 * Entries whose main facts (approval status, warnings, state of the evidence) have been compared with outside sources,
 * and the month that was last done. Leave an entry out until it really has been: its page and src/site/help/library-checks.html
 * tell readers what a date means.
 */
export const CHECKED: Record<string, string> = Object.fromEntries(
  [
    ["2026-12", "semaglutide tirzepatide retatrutide cagrilintide liraglutide dulaglutide exenatide survodutide efpeglenatide"],
    ["2026-12", "setmelanotide tesamorelin sermorelin cjc-1295 ipamorelin aod-9604 fragment-176-191 kisspeptin-10 gonadorelin"],
    ["2026-12", "bpc-157 tb-500 thymosin-beta-4 thymosin-alpha-1 kpv mots-c semax epitalon dsip dihexa rusfertide enlicitide"],
    ["2026-12", "pegcetacoplan glepaglutide apraglutide desirudin oxytocin"],
  ].flatMap(([month, ids]) => ids.split(" ").map((id) => [id, month])),
);

/** e.g. "December 2026", or null if the entry hasn't been checked. */
export function checkedIn(id: string): string | null {
  const month = CHECKED[id];
  return month ? new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }) : null;
}
