import "server-only";

import { prisma } from "@/lib/db";
import { CONCERTS, type ChoirConcert } from "@/lib/choir";

function toChoirConcert(row: {
  slug: string;
  title: string;
  startsAt: Date;
  venue: string;
  blurb: string;
  description: unknown;
  poster: string | null;
  pinned: boolean;
  ctaLabel: string | null;
  ctaHref: string | null;
  showProgramme: boolean;
  songs: {
    song: string;
    credit: string | null;
    songRef: { slug: string; isActive: boolean } | null;
  }[];
}): ChoirConcert {
  return {
    slug: row.slug,
    title: row.title,
    startsAt: row.startsAt.toISOString(),
    venue: row.venue,
    blurb: row.blurb,
    description: Array.isArray(row.description)
      ? (row.description as string[])
      : undefined,
    poster: row.poster ?? undefined,
    pinned: row.pinned,
    ctaLabel: row.ctaLabel ?? undefined,
    ctaHref: row.ctaHref ?? undefined,
    songs:
      row.showProgramme && row.songs.length > 0
        ? row.songs.map((s) => ({
            title: s.song,
            credit: s.credit ?? undefined,
            // A song taken out of the repertoire has no public page.
            slug: s.songRef?.isActive ? s.songRef.slug : undefined,
          }))
        : undefined,
  };
}

/**
 * Published concerts from the admin panel. Falls back to the bundled list so
 * the site still renders before any have been entered, or if the DB is down.
 */
export async function getConcerts(): Promise<ChoirConcert[]> {
  try {
    const rows = await prisma.concert.findMany({
      where: { isPublished: true },
      orderBy: { startsAt: "asc" },
      include: {
        songs: {
          orderBy: { sortOrder: "asc" },
          select: {
            song: true,
            credit: true,
            songRef: { select: { slug: true, isActive: true } },
          },
        },
      },
    });
    if (rows.length > 0) return rows.map(toChoirConcert);
  } catch (error) {
    // Fall through to the bundled list, but leave a trace of why.
    console.error("concerts could not be read:", error);
  }
  return CONCERTS;
}
