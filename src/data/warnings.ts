// Wording that several library entries share, so they always say the same thing.

// NAION. US regulators ordered this warning for every GLP-1 medicine on 9 November 2026; the UK's MHRA warned about
// semaglutide on 5 February 2026, putting it at up to 1 in 10,000 people.
export const SIGHT_LOSS = "Rare: sudden, painless loss or blurring of sight, usually in one eye (NAION), which can be permanent. Get urgent medical help";
/** For compounds that act on GLP-1 but aren't covered by the warning, because they aren't approved GLP-1 medicines. */
export const SIGHT_LOSS_CLASS = "Approved GLP-1 medicines warn of rare, sudden sight loss in one eye (NAION). Get urgent medical help for any sudden change in your sight";

// US compounding rules, checked 24 December 2026. Review these when the FDA publishes a final rule.

/** BPC-157, TB-500, Semax, Epitalon, MOTS-c and KPV. HHS final policy, Federal Register 2026-26219, 23 December 2026. */
export const US_COMPOUNDING_ALLOWED =
  "In July 2026 an advisory committee voted to recommend letting pharmacies compound it, against the advice of FDA staff. On 23 December 2026 the US health department said that, for now, it doesn't intend to act against licensed pharmacies that make it for one patient's prescription and meet its conditions. That is not FDA approval, it can be withdrawn, and it doesn't cover vials sold for research. The FDA has not made its final decision.";
/** Ipamorelin, CJC-1295, AOD-9604, kisspeptin-10, thymosin alpha-1 and MK-677. FDA proposed rule, Federal Register 2026-25439, 15 December 2026. */
export const US_COMPOUNDING_REFUSED =
  "In December 2026 the FDA proposed keeping it off the list of ingredients US pharmacies can compound with. That is a proposal, not a final rule.";
