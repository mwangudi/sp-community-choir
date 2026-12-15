import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Box, Button, Card, CardContent, Stack, Typography } from "@mui/material";
import { ArrowLeft, CircleCheck, TriangleAlert } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { formatConcertTime } from "@/lib/choir";
import { printableLyrics, printedDate } from "@/lib/lyrics-print";
import { posterForPrint } from "@/lib/server/poster";
import { PrintButton } from "@/components/admin/print-button";

export const metadata: Metadata = { title: "Programme booklet" };
export const dynamic = "force-dynamic";

// Nairobi keeps UTC+3 all year; printedDate reads a date in UTC.
const EAT_OFFSET = 3 * 60 * 60 * 1000;

/** The programme with its lyrics, on the same printed sheet as a worship aid. */
export default async function ConcertBookletPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireSession("TECHNICAL");
  const { id } = await params;
  const concert = await prisma.concert.findUnique({
    where: { id },
    include: {
      songs: {
        orderBy: { sortOrder: "asc" },
        include: { songRef: { select: { lyrics: true } } },
      },
    },
  });
  if (!concert) notFound();

  const cover = concert.poster ? await posterForPrint(concert.poster) : null;
  const programmeHref = `/admin/concerts/${concert.id}/programme`;
  const date = printedDate(new Date(concert.startsAt.getTime() + EAT_OFFSET));
  const bare = concert.songs.filter((s) => !s.songRef?.lyrics?.trim());

  return (
    <Stack spacing={6} className="aid-screen">
      <Stack
        className="no-print"
        direction={{ xs: "column", md: "row" }}
        spacing={4}
        sx={{ justifyContent: "space-between", alignItems: { md: "flex-end" } }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Button
            component={Link}
            href={programmeHref}
            size="small"
            color="inherit"
            startIcon={<ArrowLeft size={15} />}
            sx={{ mb: 1, ml: -1, color: "text.secondary" }}
          >
            Back to the programme
          </Button>
          <Typography variant="h4">Programme booklet</Typography>
          <Typography color="text.secondary">
            {concert.title} · {date}, {formatConcertTime(concert.startsAt.toISOString())}
          </Typography>
        </Box>
        <PrintButton pdfHref={`${programmeHref}/booklet/pdf`} />
      </Stack>

      <Box className="aid-layout">
        <Card className="aid-sheet-card">
          <Box className="aid-sheet-well" sx={{ bgcolor: "action.hover" }}>
            <article className="worship-aid">
              {cover && (
                <div className="aid-cover">
                  {/* eslint-disable-next-line @next/next/no-img-element -- printed from a data URI */}
                  <img src={cover} alt={`Poster for ${concert.title}`} />
                </div>
              )}
              <header>
                <h1 className="aid-title">
                  {concert.title.toUpperCase()} | {date.toUpperCase()}
                  <span className="aid-parish">{concert.venue.toUpperCase()}</span>
                </h1>
              </header>
              {concert.songs.map((s, index) => (
                <section key={s.id} className="aid-item">
                  <h2 className="aid-part">
                    {index + 1}. {s.song.toUpperCase()}
                    {s.credit && <span className="aid-credit"> {s.credit}</span>}
                  </h2>
                  {s.songRef?.lyrics && (
                    <div
                      className="aid-lyrics"
                      dangerouslySetInnerHTML={{ __html: printableLyrics(s.songRef.lyrics) }}
                    />
                  )}
                </section>
              ))}
              {concert.programmeNote && (
                <footer className="aid-dedication">
                  <p style={{ whiteSpace: "pre-line" }}>{concert.programmeNote}</p>
                </footer>
              )}
            </article>
          </Box>
        </Card>

        <Card className="no-print">
          <CardContent>
            <Stack direction="row" spacing={2} sx={{ alignItems: "center", mb: 3 }}>
              <Box
                sx={{ display: "flex", color: bare.length === 0 ? "success.main" : "warning.main" }}
              >
                {bare.length === 0 ? <CircleCheck size={18} /> : <TriangleAlert size={18} />}
              </Box>
              <Typography variant="h6">Lyrics check</Typography>
            </Stack>
            <Typography variant="body2" color="text.secondary">
              {concert.songs.length === 0
                ? "No songs yet — add them to the programme first."
                : bare.length === 0
                  ? `All ${concert.songs.length} songs print with their words.`
                  : "These print as a title only:"}
            </Typography>
            <Stack spacing={1} sx={{ mt: 2 }}>
              {bare.map((s) => (
                <Stack
                  key={s.id}
                  direction="row"
                  spacing={2}
                  sx={{ justifyContent: "space-between", alignItems: "baseline" }}
                >
                  <Typography variant="body2">{s.song}</Typography>
                  {s.songSlug ? (
                    <Button component={Link} href={`/admin/songs/${s.songSlug}`} size="small">
                      Edit song
                    </Button>
                  ) : (
                    <Typography variant="caption" color="text.secondary">
                      not linked
                    </Typography>
                  )}
                </Stack>
              ))}
            </Stack>
          </CardContent>
        </Card>
      </Box>
    </Stack>
  );
}
