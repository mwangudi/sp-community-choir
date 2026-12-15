/** How lyrics are set on a printed sheet: worship aids and concert programmes. */

/**
 * The printed heading uses three-letter months, "22 Nov 2026". Spelled out
 * here because en-GB formatting gives "Sept" for September. A plan's date is
 * a DATE stored as UTC midnight, so it is read in UTC.
 */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function printedDate(date: Date) {
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

/**
 * A short paragraph — a refrain, a verse — reads best kept on one page. A long
 * one, often a whole hymn stored as one block, must be free to run on: held
 * together it jumped to the next page whole and left a gap behind it.
 */
const KEEP_TOGETHER_LINES = 6;

function markShortParagraphs(html: string) {
  return html.replace(/<p>([\s\S]*?)<\/p>/g, (whole, body: string) => {
    const lines = (body.match(/<br\s*\/?>/g) ?? []).length + 1;
    return lines <= KEEP_TOGETHER_LINES ? `<p class="aid-keep">${body}</p>` : whole;
  });
}

/**
 * The printed aid sets a verse number in bold and a braced refrain bold
 * throughout. Lyrics are stored as escaped text, so only line starts match.
 */
function emphasise(html: string) {
  return html
    .split(/(<br \/>|<\/p><p>|<p>|<\/p>)/)
    .map((part) => {
      if (part.startsWith("<")) return part;
      if (/[{}]/.test(part)) return `<strong>${part}</strong>`;
      return part.replace(/^(\s*\d+\.)/, "<strong>$1</strong>");
    })
    .join("");
}

/** Stored lyrics, ready for a `.aid-lyrics` block. */
export function printableLyrics(html: string) {
  return markShortParagraphs(emphasise(html));
}
