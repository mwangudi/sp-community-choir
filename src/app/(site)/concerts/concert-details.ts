/**
 * The Concerts page lays a concert's detail lines out by kind: its time
 * range beside the date, its uniform in a box of its own, the rest as the
 * programme. The admin enters them as plain lines, so they are sorted here.
 */

import { formatConcertTime, type ChoirConcert } from "@/lib/choir";

const TZ = "Africa/Nairobi";

/** "6:30 pm – 8:30 pm" or "Starts at 6:00 pm": the time is already shown. */
const TIME_RANGE = /^\d{1,2}(:\d{2})?\s*[ap]m\s*[–-]\s*\d{1,2}(:\d{2})?\s*[ap]m$/i;
const STARTS_AT = /^starts? at \d{1,2}(:\d{2})?\s*[ap]m\.?$/i;
const UNIFORM = /^uniform:\s*/i;
/** "1. O Come, All Ye Faithful": a numbered line is a piece on the programme. */
const NUMBERED = /^\d+[.)]\s+/;

export type ConcertDetails = {
  /** "6:30 pm – 8:30 pm", or the start time alone. */
  time: string;
  uniform?: string;
  /** Lines about shoes and the like that go with the uniform. */
  dress: string[];
  /** Other lines: who takes part, donations and the like. */
  programme: string[];
  /** The pieces to be sung, in order. */
  songs: string[];
};

export function concertDetails(concert: ChoirConcert): ConcertDetails {
  let time = formatConcertTime(concert.startsAt);
  let uniform: string | undefined;
  const dress: string[] = [];
  const programme: string[] = [];
  const songs: string[] = [];

  for (const raw of concert.description ?? []) {
    const line = raw.trim();
    if (TIME_RANGE.test(line)) time = line.replace(/\s*[–-]\s*/, " – ");
    else if (STARTS_AT.test(line)) continue;
    else if (UNIFORM.test(line)) uniform = line.replace(UNIFORM, "").replace(/\.$/, "");
    else if (/uniforms? (are|is) paired|closed shoes/i.test(line)) dress.push(line);
    else if (NUMBERED.test(line)) songs.push(line.replace(NUMBERED, ""));
    else programme.push(line);
  }
  // The programme kept in the admin replaces any numbered lines.
  const listed = concert.songs?.map((s) => (s.credit ? `${s.title} (${s.credit})` : s.title));
  return { time, uniform, dress, programme, songs: listed ?? songs };
}

function part(iso: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, ...options }).format(new Date(iso));
}

/** "FRI · 18 DEC" for the badge on a card's picture. */
export function dateBadge(iso: string) {
  const weekday = part(iso, { weekday: "short" });
  const day = part(iso, { day: "numeric", month: "short" });
  return `${weekday} · ${day}`.toUpperCase();
}

/** "Sun, 13 Dec 2026" for the compact recent cards. */
export function shortDate(iso: string) {
  return part(iso, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

/** "December 2026", or "December 2026 – January 2027" when they span two. */
export function monthSpan(concerts: ChoirConcert[]) {
  const months = [...new Set(concerts.map((c) => part(c.startsAt, { month: "long", year: "numeric" })))];
  if (months.length <= 1) return months[0] ?? "";
  return `${months[0]} – ${months[months.length - 1]}`;
}

/** "Today", "Tomorrow", "In 4 days", counted in Nairobi calendar days. */
export function countdown(iso: string, now = new Date()) {
  const day = (d: Date) => Date.parse(new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d));
  const days = Math.round((day(new Date(iso)) - day(now)) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days < 14) return `In ${days} days`;
  return `In ${Math.round(days / 7)} weeks`;
}

/** Choir photographs for concerts without a poster of their own. */
const FALLBACK_PICTURES = [
  "/gallery/pic-3.avif",
  "/gallery/pic-1.avif",
  "/gallery/pic-5.avif",
  "/gallery/pic-2.avif",
  "/gallery/pic-4.avif",
];

export function pictureFor(concert: ChoirConcert, index: number) {
  return concert.poster ?? FALLBACK_PICTURES[index % FALLBACK_PICTURES.length];
}
