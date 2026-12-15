import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { ListMusic, MapPin, Pencil, Ticket } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { oneParam, pageWindow, pickParam, type ListParam } from "@/lib/list-params";
import { formatDate } from "@/lib/utils";
import { ConfirmDelete } from "@/components/admin/confirm-delete";
import { DataToolbar } from "@/components/admin/data-toolbar";
import { NoMatches } from "@/components/admin/no-matches";
import { PaginationBar } from "@/components/admin/pagination-bar";
import { deleteConcert } from "./actions";

export const metadata: Metadata = { title: "Concerts" };
export const dynamic = "force-dynamic";

const PER_PAGE = 8;

export default async function ConcertsPage({
  searchParams,
}: {
  searchParams: Promise<Record<"q" | "when" | "website" | "page", ListParam>>;
}) {
  await requireSession("TECHNICAL");
  const sp = await searchParams;
  const q = oneParam(sp.q);
  const when = pickParam(sp.when, ["upcoming", "past"]);
  const website = pickParam(sp.website, ["visible", "hidden"]);
  const now = new Date();

  const where: Prisma.ConcertWhereInput = {
    ...(when ? { startsAt: when === "upcoming" ? { gt: now } : { lte: now } } : {}),
    ...(website ? { isPublished: website === "visible" } : {}),
    ...(q
      ? { OR: [{ title: { contains: q } }, { venue: { contains: q } }, { blurb: { contains: q } }] }
      : {}),
  };
  const [total, everything] = await Promise.all([
    prisma.concert.count({ where }),
    prisma.concert.count(),
  ]);
  const { page, pageCount, skip, take } = pageWindow(sp.page, total, PER_PAGE);
  const concerts = await prisma.concert.findMany({
    where,
    orderBy: [{ startsAt: "desc" }, { id: "asc" }],
    include: { _count: { select: { songs: true } } },
    skip,
    take,
  });

  return (
    <Stack spacing={6}>
      <Box>
        <Typography variant="h4">Concerts</Typography>
        <Typography color="text.secondary">Upcoming and past events.</Typography>
      </Box>

      {everything === 0 ? (
        <Card>
          <CardContent sx={{ textAlign: "center", py: 12 }}>
            <Ticket size={32} style={{ opacity: 0.35, margin: "0 auto" }} />
            <Typography sx={{ mt: 2 }}>No concerts yet</Typography>
            <Button
              component={Link}
              href="/admin/concerts/new"
              sx={{ mt: 3 }}
              variant="contained"
            >
              Add the first one
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <DataToolbar
              basePath="/admin/concerts"
              searchPlaceholder="Search title, venue or blurb"
              createHref="/admin/concerts/new"
              createLabel="New concert"
              dialogTitle="Filter concerts"
              filters={[
                {
                  name: "when",
                  label: "When",
                  anyLabel: "Any time",
                  options: [
                    { value: "upcoming", label: "Upcoming" },
                    { value: "past", label: "Past" },
                  ],
                },
                {
                  name: "website",
                  label: "Website",
                  anyLabel: "Visible or hidden",
                  options: [
                    { value: "visible", label: "Visible" },
                    { value: "hidden", label: "Hidden" },
                  ],
                },
              ]}
            />
          </Card>

          {concerts.length === 0 ? (
            <Card>
              <NoMatches label="concerts" />
            </Card>
          ) : (
            <Box
              sx={{
                display: "grid",
                gap: 6,
                gridTemplateColumns: { xs: "1fr", md: "repeat(2, 1fr)", xl: "repeat(3, 1fr)" },
              }}
            >
              {concerts.map((c) => (
                <Card key={c.id}>
                  <CardContent>
                    <Stack direction="row" spacing={2} sx={{ alignItems: "center", flexWrap: "wrap", gap: 2 }}>
                      <Chip
                        size="small"
                        color={c.startsAt > now ? "success" : "default"}
                        label={c.startsAt > now ? "Upcoming" : "Past"}
                      />
                      {c.pinned && <Chip size="small" variant="outlined" label="Pinned" />}
                      {!c.isPublished && <Chip size="small" color="warning" label="Hidden" />}
                    </Stack>
                    <Typography variant="h6" sx={{ mt: 3 }}>
                      {c.title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {formatDate(c.startsAt)}
                    </Typography>
                    <Stack direction="row" spacing={1} sx={{ mt: 2, alignItems: "center" }}>
                      <MapPin size={13} />
                      <Typography variant="caption" color="text.secondary">
                        {c.venue}
                      </Typography>
                    </Stack>
                    <Typography variant="body2" sx={{ mt: 3 }}>
                      {c.blurb}
                    </Typography>
                    <Stack
                      direction="row"
                      spacing={1}
                      sx={{ mt: 4, justifyContent: "flex-end", alignItems: "center" }}
                    >
                      <Button
                        component={Link}
                        href={`/admin/concerts/${c.id}/programme`}
                        size="small"
                        variant="outlined"
                        color="inherit"
                        startIcon={<ListMusic size={15} />}
                        sx={{ mr: "auto" }}
                      >
                        Programme{c._count.songs > 0 ? ` (${c._count.songs})` : ""}
                      </Button>
                      <Tooltip title="Edit">
                        <IconButton
                          size="small"
                          component={Link}
                          href={`/admin/concerts/${c.id}`}
                          aria-label={`Edit ${c.title}`}
                        >
                          <Pencil size={16} />
                        </IconButton>
                      </Tooltip>
                      <ConfirmDelete action={deleteConcert} id={c.id} name={c.title} />
                    </Stack>
                  </CardContent>
                </Card>
              ))}
            </Box>
          )}

          {concerts.length > 0 && (
            <PaginationBar
              page={page}
              pageCount={pageCount}
              total={total}
              shown={concerts.length}
              basePath="/admin/concerts"
              params={{ q, when, website }}
              label="concerts"
            />
          )}
        </>
      )}
    </Stack>
  );
}
