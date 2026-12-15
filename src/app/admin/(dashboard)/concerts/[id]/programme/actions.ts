"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { uploadPoster } from "@/lib/server/poster";
import { deleteImage } from "@/lib/storage";

export type ProgrammeFormState = { error?: string };

type IncomingSong = { song?: unknown; songSlug?: unknown; credit?: unknown };

const clean = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 190) : "");

export async function saveProgramme(
  _prev: ProgrammeFormState,
  formData: FormData,
): Promise<ProgrammeFormState> {
  await requireSession("TECHNICAL");

  const id = String(formData.get("concertId") ?? "");
  const concert = await prisma.concert.findUnique({
    where: { id },
    select: { id: true, slug: true, poster: true },
  });
  if (!concert) return { error: "That concert no longer exists" };

  let incoming: IncomingSong[];
  try {
    const parsed: unknown = JSON.parse(String(formData.get("songs") ?? "[]"));
    if (!Array.isArray(parsed)) throw new Error("not a list");
    incoming = parsed as IncomingSong[];
  } catch {
    return { error: "The programme could not be read" };
  }

  const rows = incoming
    .filter((s) => clean(s.song))
    .map((s, sortOrder) => ({
      song: clean(s.song),
      songSlug: clean(s.songSlug) || null,
      credit: clean(s.credit) || null,
      sortOrder,
    }));

  // A song may have left the library since the page was opened; keep its title.
  const slugs = rows.flatMap((r) => r.songSlug ?? []);
  const known = new Set(
    (await prisma.song.findMany({ where: { slug: { in: slugs } }, select: { slug: true } })).map(
      (s) => s.slug,
    ),
  );
  const songs = rows.map((r) => ({
    ...r,
    songSlug: r.songSlug && known.has(r.songSlug) ? r.songSlug : null,
  }));

  const { poster, error } = await uploadPoster(formData);
  if (error) return { error };

  try {
    // Rows have no stable identity in the form, so replace them wholesale.
    await prisma.$transaction([
      prisma.concertSong.deleteMany({ where: { concertId: id } }),
      prisma.concert.update({
        where: { id },
        data: {
          programmeNote: String(formData.get("programmeNote") ?? "").trim() || null,
          showProgramme: formData.get("showProgramme") === "on",
          songs: { create: songs },
          ...(poster ? { poster } : {}),
        },
      }),
    ]);
  } catch (e) {
    if (poster) await deleteImage(poster);
    throw e;
  }
  if (poster && concert.poster) await deleteImage(concert.poster);

  revalidatePath("/admin/concerts");
  revalidatePath("/concerts");
  revalidatePath(`/concerts/${concert.slug}`);
  // Straight to the preview: the booklet is what the list is for.
  redirect(
    formData.get("then") === "booklet"
      ? `/admin/concerts/${id}/programme/booklet?saved=1`
      : `/admin/concerts/${id}/programme?saved=1`,
  );
}
