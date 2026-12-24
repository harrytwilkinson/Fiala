// Safety warnings that several library entries share, so they always say the same thing.

// NAION. US regulators ordered this warning for every GLP-1 medicine on 9 November 2026; the UK's MHRA warned about
// semaglutide on 5 February 2026, putting it at up to 1 in 10,000 people.
export const SIGHT_LOSS = "Rare: sudden, painless loss or blurring of sight, usually in one eye (NAION), which can be permanent. Get urgent medical help";
/** For compounds that act on GLP-1 but aren't covered by the warning, because they aren't approved GLP-1 medicines. */
export const SIGHT_LOSS_CLASS = "Approved GLP-1 medicines warn of rare, sudden sight loss in one eye (NAION). Get urgent medical help for any sudden change in your sight";
