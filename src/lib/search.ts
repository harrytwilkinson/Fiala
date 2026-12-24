// Library search that forgives how people actually type: "bpc157", "GHK cu" and "semiglutide" all find
// what was meant. Best matches come first; misspellings are only tried when nothing matches directly.

export interface Searchable {
  name: string;
  aliases: string[];
  commonUses?: string[];
  category?: string;
}

/** British and American spellings of the words people look up, so either finds the other. */
const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ageing/g, "aging")
    .replace(/(tum|lab)our/g, "$1or")
    .replace(/analogue/g, "analog")
    .replace(/oe(strogen|dema|sophag)/g, "e$1")
    .replace(/rrhoea/g, "rrhea")
    .replace(/aemi/g, "emi");
/** Letters and digits only, so hyphens and spaces don't matter. */
const squash = (s: string) => fold(s).replace(/[^\p{L}\p{N}]+/gu, "");
const words = (s: string) => fold(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Edit distance between two strings, giving up (returning max + 1) once it passes `max`. */
export function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (Math.min(...row) > max) return max + 1;
    prev = row;
  }
  return Math.min(prev[b.length], max + 1);
}

/** Lower is better; Infinity means no match. */
function score(item: Searchable, q: string, qWords: string[]): number {
  const name = squash(item.name);
  const aliases = item.aliases.map(squash);
  if (name === q || aliases.includes(q)) return 0;
  if (name.startsWith(q)) return 1;
  if (aliases.some((a) => a.startsWith(q))) return 2;
  if ([item.name, ...item.aliases].some((n) => words(n).some((w) => w.startsWith(q)))) return 3;
  if (name.includes(q)) return 4;
  if (aliases.some((a) => a.includes(q))) return 5;
  const about = words([...(item.commonUses ?? []), item.category ?? ""].join(" "));
  if (qWords.every((w) => about.some((x) => x.startsWith(w)))) return 6;
  return Infinity;
}

function typoScore(item: Searchable, q: string): number {
  const max = q.length >= 8 ? 2 : 1;
  const best = Math.min(
    ...[item.name, ...item.aliases].flatMap((n) => {
      const full = squash(n);
      // Compare with the start of the name too, so a half-typed misspelling still finds it.
      return [editDistance(q, full, max), editDistance(q, full.slice(0, q.length), max)];
    }),
  );
  return best <= max ? best : Infinity;
}

export function searchItems<T extends Searchable>(items: T[], query: string): T[] {
  const q = squash(query);
  const byName = (a: T, b: T) => a.name.localeCompare(b.name);
  if (!q) return [...items].sort(byName);
  const rank = (fn: (item: T) => number) =>
    items
      .map((item) => ({ item, s: fn(item) }))
      .filter((r) => r.s !== Infinity)
      .sort((a, b) => a.s - b.s || byName(a.item, b.item))
      .map((r) => r.item);
  const direct = rank((item) => score(item, q, words(query)));
  return direct.length > 0 || q.length < 5 ? direct : rank((item) => typoScore(item, q));
}
