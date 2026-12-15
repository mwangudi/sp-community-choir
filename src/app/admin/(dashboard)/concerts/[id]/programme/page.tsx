import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Box, Stack, Typography } from "@mui/material";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { songOptions } from "@/lib/server/song-options";
import { formatDate } from "@/lib/utils";
import { ProgrammeForm } from "./programme-form";

export const metadata: Metadata = { title: "Concert programme" };
export const dynamic = "force-dynamic";

export default async function ConcertProgrammePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireSession("TECHNICAL");
  const { id } = await params;
  const [concert, songs] = await Promise.all([
    prisma.concert.findUnique({
      where: { id },
      include: { songs: { orderBy: { sortOrder: "asc" } } },
    }),
    songOptions(),
  ]);
  if (!concert) notFound();

  return (
    <Stack spacing={6}>
      <Box>
        <Typography variant="h4">Concert programme</Typography>
        <Typography color="text.secondary">
          {concert.title} · {formatDate(concert.startsAt)}
        </Typography>
      </Box>
      <ProgrammeForm
        concertId={concert.id}
        songs={songs}
        programme={concert.songs.map((s) => ({
          song: s.song,
          songSlug: s.songSlug,
          credit: s.credit ?? "",
        }))}
        poster={concert.poster}
        note={concert.programmeNote ?? ""}
        showProgramme={concert.showProgramme}
      />
    </Stack>
  );
}
