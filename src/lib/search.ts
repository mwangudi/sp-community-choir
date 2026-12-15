/**
 * The one rule every search box uses, on the server and in the browser. It is
 * the same rule as in Booklab; keep the two alike.
 *
 * - Any characters can be typed: the text is matched as plain text, never as a
 *   pattern.
 * - Words can come in any order: "night holy" finds "O Holy Night". Every word
 *   typed must appear in the item.
 * - A word of letters must match the start of a word: "hol" finds "Holy", but
 *   "oly" does not. Letters and digits written together count as separate
 *   words, so "th" finds "27th".
 * - A word with a digit in it (a Sunday, a psalm number) may match anywhere:
 *   "27" finds "Psalm 127" as well as "27th Sunday".
 * - Capitals, accents and punctuation or spacing inside a word don't have to
 *   match: "noel" finds "Noël", and "ngombe" finds "Ng'ombe".
 */

const COMBINING_MARKS = /[̀-ͯ]/g;
const fold = (s: string) => s.normalize("NFKD").replace(COMBINING_MARKS, "").toLowerCase();
/** Letters and digits only, for matching across punctuation and spaces. */
const squash = (s: string) => s.replace(/[^\p{L}\p{N}]+/gu, "");

/**
 * A text made ready to search: its letters and digits run together
 * ("Ng'ombe 2" → "ngombe2"), with where each word starts: after a space or
 * punctuation, and where letters turn to digits or back.
 */
export type SearchIndex = { hay: string; joined: string; starts: number[] };

/**
 * Prepares a text once. Keep the result for long texts searched again and again
 * (lyrics, on every key typed); short ones are remembered by the matcher.
 */
export function indexText(text: string): SearchIndex {
  const hay = fold(text);
  let joined = "";
  const starts: number[] = [];
  let prev = 0; // 0 none, 1 letter, 2 digit
  let gap = true;
  for (const ch of hay) {
    const c = ch.charCodeAt(0);
    // Plain letters and digits are told apart by code; anything else by its Unicode class.
    const kind =
      c >= 48 && c <= 57
        ? 2
        : c >= 97 && c <= 122
          ? 1
          : c < 128
            ? 0
            : /\p{N}/u.test(ch)
              ? 2
              : /\p{L}/u.test(ch)
                ? 1
                : 0;
    if (kind === 0) {
      gap = true;
      continue;
    }
    if (gap || kind !== prev) starts.push(joined.length);
    joined += ch;
    prev = kind;
    gap = false;
  }
  return { hay, joined, starts };
}

/** Titles and names are searched again and again, so they are kept: a few MB at most. */
const CACHE_ENTRIES = 5_000;
/** Longer texts (lyrics) are never kept here; whoever holds them can keep an index. */
const CACHE_TEXT_LENGTH = 300;
const cache = new Map<string, SearchIndex>();

function indexed(text: string): SearchIndex {
  if (text.length > CACHE_TEXT_LENGTH) return indexText(text);
  const hit = cache.get(text);
  if (hit) return hit;
  const index = indexText(text);
  if (cache.size >= CACHE_ENTRIES) cache.clear();
  cache.set(text, index);
  return index;
}

export type Matcher = {
  /** Nothing to search for, so everything matches. */
  empty: boolean;
  /** Whether an item matches. */
  test: (text: string | SearchIndex | null | undefined) => boolean;
  /** Whether it contains the typed text as written, so it can be listed first. */
  exact: (text: string | null | undefined) => boolean;
};

/** Prepares a query once, so a long list is tested without re-reading it for every item. */
export function makeMatcher(query: string): Matcher {
  const phrase = fold(query).trim().replace(/\s+/g, " ");
  const words = phrase
    .split(" ")
    .filter(Boolean)
    .map((w) => {
      const s = squash(w);
      return { w, s, digits: /\p{N}/u.test(s) };
    });
  return {
    empty: words.length === 0,
    test: (text) => {
      if (words.length === 0) return true;
      const { hay, joined, starts } =
        typeof text === "object" && text ? text : indexed(text ?? "");
      return words.every(({ w, s, digits }) => {
        // Only punctuation typed: look for it as it is.
        if (s === "") return hay.includes(w);
        if (digits) return joined.includes(s);
        return starts.some((i) => joined.startsWith(s, i));
      });
    },
    // The phrase as typed, starting at the start of a word, as `test` asks of each word.
    exact: (text) => {
      if (phrase === "") return false;
      const hay = fold(text ?? "").replace(/\s+/g, " ");
      for (let i = hay.indexOf(phrase); i >= 0; i = hay.indexOf(phrase, i + 1)) {
        if (
          i === 0 ||
          !/[\p{L}\p{N}]/u.test(hay[i - 1]) ||
          /\p{N}/u.test(phrase[0]) !== /\p{N}/u.test(hay[i - 1])
        )
          return true;
      }
      return false;
    },
  };
}

/** Several fields of one item (title, composer…) as one text to search. */
export const joinFields = (fields: Array<string | null | undefined>): string =>
  fields.filter(Boolean).join(" ");

/**
 * A picker's options that match, those with the typed text exactly as written
 * first. Otherwise they stay in the order given.
 */
export function searchOptions<T>(options: T[], query: string, text: (option: T) => string): T[] {
  const m = makeMatcher(query);
  if (m.empty) return options;
  const hits = options.filter((o) => m.test(text(o)));
  const exact = new Set(hits.filter((o) => m.exact(text(o))));
  return [...exact, ...hits.filter((o) => !exact.has(o))];
}
