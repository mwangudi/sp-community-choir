import type { Metadata } from "next";
import Link from "next/link";
import type {
  CopyrightStatus,
  LiturgicalSeason,
  MassPart,
  Prisma,
  SongLanguage,
} from "@prisma/client";
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Card,
  Chip,
  Divider,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  Tooltip,
  Typography,
} from "@mui/material";
import { Music2, Pencil, Plus, ShieldAlert } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { listPage } from "@/lib/server/search-list";
import { oneParam, type ListParam } from "@/lib/list-params";
import { lyricsText } from "@/lib/songs";
import { PaginationBar } from "@/components/admin/pagination-bar";
import { ADMIN_SURFACE } from "@/components/admin/surface";
import { massPartLabel } from "@/lib/mass-parts";
import { SongsToolbar } from "./songs-toolbar";

export const metadata: Metadata = { title: "Repertoire" };
export const dynamic = "force-dynamic";

const PER_PAGE = 15;

/**
 * A psalm is filed under one Sunday and also known by the others it is sung on,
 * so a song's other titles count as much as its own.
 */
const songNames = (s: { title: string; aliases: Prisma.JsonValue }) => [
  s.title,
  ...(Array.isArray(s.aliases) ? s.aliases : []).filter((a) => typeof a === "string"),
];

const RIGHTS_COLOR: Record<CopyrightStatus, "success" | "info" | "error" | "warning"> = {
  PUBLIC_DOMAIN: "success",
  LICENSED: "info",
  COPYRIGHTED: "error",
  UNKNOWN: "warning",
};

/**
 * Badge text. The theme's own "dark" shades are still bright (#E6A200 for
 * warning) and read poorly on their pale tint, so these are picked for
 * contrast against it.
 */
const RIGHTS_TEXT: Record<CopyrightStatus, string> = {
  PUBLIC_DOMAIN: "#2F6F00",
  LICENSED: "#0A6A9C",
  COPYRIGHTED: "#B3261E",
  UNKNOWN: "#7A5000",
};

const LANGUAGES: SongLanguage[] = [
  "ENGLISH",
  "SWAHILI",
  "LATIN",
  "MALAGASY",
  "OTHER",
];

const RIGHTS: CopyrightStatus[] = [
  "PUBLIC_DOMAIN",
  "LICENSED",
  "COPYRIGHTED",
  "UNKNOWN",
];

const SEASONS: LiturgicalSeason[] = [
  "ADVENT",
  "CHRISTMAS",
  "ORDINARY_TIME",
  "LENT",
  "TRIDUUM",
  "EASTER",
];

const MASS_PARTS: MassPart[] = [
  "ENTRANCE",
  "PENITENTIAL",
  "KYRIE",
  "GLORIA",
  "RESPONSORIAL_PSALM",
  "GOSPEL_ACCLAMATION",
  "GOSPEL_PROCESSION",
  "CREED",
  "OFFERTORY",
  "PREPARATION_OF_GIFTS",
  "TITHE",
  "SANCTUS",
  "MYSTERY_OF_FAITH",
  "GREAT_AMEN",
  "OUR_FATHER",
  "SIGN_OF_PEACE",
  "AGNUS_DEI",
  "COMMUNION",
  "ANIMA_CHRISTI",
  "THANKSGIVING",
  "RECESSIONAL",
  "MARIAN_HYMN",
];

type SortKey = "title" | "composer" | "language" | "copyrightStatus";

const SORT_KEYS: SortKey[] = ["title", "composer", "language", "copyrightStatus"];

const COLUMNS: { key: SortKey | "massParts"; label: string; sortable: boolean }[] = [
  { key: "title", label: "Title", sortable: true },
  { key: "composer", label: "Composer", sortable: true },
  { key: "language", label: "Language", sortable: true },
  { key: "massParts", label: "Mass parts", sortable: false },
  { key: "copyrightStatus", label: "Rights", sortable: true },
];

export default async function SongsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: ListParam;
    language?: string;
    rights?: string;
    seasons?: string;
    parts?: string;
    sort?: string;
    dir?: string;
    page?: ListParam;
  }>;
}) {
  await requireSession("TECHNICAL");

  const sp = await searchParams;
  const q = oneParam(sp.q);
  const language = LANGUAGES.includes(sp.language as SongLanguage)
    ? (sp.language as SongLanguage)
    : undefined;
  const rights = RIGHTS.includes(sp.rights as CopyrightStatus)
    ? (sp.rights as CopyrightStatus)
    : undefined;
  const chosenSort = SORT_KEYS.find((key) => key === sp.sort);
  const sort: SortKey = chosenSort ?? "title";
  const dir: "asc" | "desc" = sp.dir === "desc" ? "desc" : "asc";

  const pickedSeasons = (sp.seasons?.split(",") ?? []).filter((v) =>
    SEASONS.includes(v as LiturgicalSeason),
  );
  const pickedParts = (sp.parts?.split(",") ?? []).filter((v) =>
    MASS_PARTS.includes(v as MassPart),
  );

  // Seasons and massParts are JSON arrays, so match any of the chosen values.
  const jsonAny = (field: "seasons" | "massParts", values: string[]) =>
    values.length
      ? { OR: values.map((v) => ({ [field]: { array_contains: v } })) }
      : {};

  const where: Prisma.SongWhereInput = {
    AND: [
      language ? { language } : {},
      rights ? { copyrightStatus: rights } : {},
      jsonAny("seasons", pickedSeasons),
      jsonAny("massParts", pickedParts),
    ],
  };

  const orderBy: Prisma.SongOrderByWithRelationInput = { [sort]: dir };
  const [{ rows: songs, total, page, pageCount }, catalogue, unknown] = await Promise.all([
    listPage({
      q,
      page: sp.page,
      perPage: PER_PAGE,
      key: "slug",
      count: () => prisma.song.count({ where }),
      rows: (window) => prisma.song.findMany({ where, orderBy, ...window }),
      candidates: () =>
        prisma.song.findMany({
          where,
          orderBy,
          select: {
            slug: true,
            title: true,
            aliases: true,
            composer: true,
            arranger: true,
            lyrics: true,
          },
        }),
      // Many songs are known by a line of the chorus, not the title.
      fields: (s) => [...songNames(s), s.composer, s.arranger, lyricsText(s.lyrics)],
      firstFields: chosenSort ? undefined : songNames,
      rowsByKey: (slugs) => prisma.song.findMany({ where: { slug: { in: slugs } } }),
    }),
    prisma.song.count(),
    prisma.song.count({ where: { copyrightStatus: "UNKNOWN" } }),
  ]);

  const filtered = Boolean(
    q || language || rights || pickedSeasons.length || pickedParts.length,
  );

  const sortHref = (key: SortKey) => {
    const next = new URLSearchParams();
    if (q) next.set("q", q);
    if (language) next.set("language", language);
    if (rights) next.set("rights", rights);
    if (pickedSeasons.length) next.set("seasons", pickedSeasons.join(","));
    if (pickedParts.length) next.set("parts", pickedParts.join(","));
    next.set("sort", key);
    // Clicking the active column flips direction; a new column starts ascending.
    next.set("dir", sort === key && dir === "asc" ? "desc" : "asc");
    return `/admin/songs?${next.toString()}`;
  };

  return (
    <Stack spacing={6}>
      <Box>
        <Typography variant="h4">Repertoire</Typography>
        <Typography color="text.secondary">
          {catalogue} songs in the catalogue.
        </Typography>
      </Box>

      {unknown > 0 && (
        <Alert severity="warning" icon={<ShieldAlert size={22} />}>
          <AlertTitle sx={{ fontWeight: 500 }}>
            {unknown} song{unknown === 1 ? "" : "s"} need a copyright check
          </AlertTitle>
          Their scores stay members-only until the rights are confirmed.
        </Alert>
      )}

      <Card>
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={3}
          sx={{
            px: 4,
            pt: 4,
            alignItems: { md: "center" },
            justifyContent: "space-between",
          }}
        >
          <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
            <Box
              sx={{ width: 3, height: 20, borderRadius: 1, bgcolor: "secondary.main" }}
            />
            <Typography sx={{ fontWeight: 600 }}>All songs</Typography>
          </Stack>
          <Chip
            size="small"
            label={`${total} record${total === 1 ? "" : "s"}`}
            variant="outlined"
          />
        </Stack>

        <SongsToolbar
          languages={LANGUAGES.map((v) => ({ value: v, label: massPartLabel(v) }))}
          rights={RIGHTS.map((v) => ({ value: v, label: massPartLabel(v) }))}
          seasons={SEASONS.map((v) => ({ value: v, label: massPartLabel(v) }))}
          parts={MASS_PARTS.map((v) => ({ value: v, label: massPartLabel(v) }))}
        />
        <Divider />

        {songs.length === 0 ? (
          <Box sx={{ textAlign: "center", py: 10 }}>
            <Music2 size={32} style={{ opacity: 0.35, margin: "0 auto" }} />
            <Typography sx={{ mt: 2, fontWeight: 600 }}>
              {filtered ? "No songs match those filters" : "No songs yet"}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {filtered
                ? "Try a different search or clear the filters."
                : "Add the first song to start the catalogue."}
            </Typography>
          </Box>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow
                  sx={{
                    "& th": {
                      bgcolor: ADMIN_SURFACE.bg,
                      color: "#fff",
                      fontWeight: 600,
                      textTransform: "uppercase",
                      letterSpacing: 0.4,
                      fontSize: 12,
                      whiteSpace: "nowrap",
                      borderBottom: 0,
                    },
                    // Sort labels carry their own colour, so force them light.
                    "& .MuiTableSortLabel-root, & .MuiTableSortLabel-root:hover, & .MuiTableSortLabel-root.Mui-active":
                      { color: "#fff" },
                    "& .MuiTableSortLabel-icon": {
                      color: `${ADMIN_SURFACE.accent} !important`,
                    },
                  }}
                >
                  {COLUMNS.map((col) => (
                    <TableCell key={col.key}>
                      {col.sortable ? (
                        <TableSortLabel
                          component={Link}
                          href={sortHref(col.key as SortKey)}
                          active={sort === col.key}
                          direction={sort === col.key ? dir : "asc"}
                        >
                          {col.label}
                        </TableSortLabel>
                      ) : (
                        col.label
                      )}
                    </TableCell>
                  ))}
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody
                sx={{
                  "& tr:nth-of-type(even)": { bgcolor: "action.hover" },
                  "& td": { borderBottom: "none", py: 1.5 },
                }}
              >
                {songs.map((song) => {
                  const parts = Array.isArray(song.massParts)
                    ? (song.massParts as string[])
                    : [];
                  return (
                    <TableRow key={song.slug} hover>
                      <TableCell>
                        <Typography
                          component={Link}
                          href={`/admin/songs/${song.slug}`}
                          variant="body2"
                          sx={{
                            fontWeight: 600,
                            color: "text.primary",
                            textDecoration: "none",
                            "&:hover": { color: "primary.main" },
                          }}
                        >
                          {song.title}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ color: "text.secondary" }}>
                        {song.composer ?? "—"}
                      </TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        {massPartLabel(song.language)}
                      </TableCell>
                      <TableCell>
                        <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1 }}>
                          {parts.slice(0, 3).map((p) => (
                            <Chip
                              key={p}
                              size="small"
                              variant="outlined"
                              label={massPartLabel(p)}
                            />
                          ))}
                          {parts.length > 3 && (
                            <Tooltip title={parts.slice(3).map(massPartLabel).join(", ")}>
                              <Chip
                                size="small"
                                variant="outlined"
                                label={`+${parts.length - 3}`}
                              />
                            </Tooltip>
                          )}
                        </Stack>
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={massPartLabel(song.copyrightStatus)}
                          sx={{
                            fontWeight: 500,
                            whiteSpace: "nowrap",
                            color: RIGHTS_TEXT[song.copyrightStatus],
                            backgroundColor: `rgb(var(--mui-palette-${
                              RIGHTS_COLOR[song.copyrightStatus]
                            }-mainChannel) / 0.16)`,
                          }}
                        />
                      </TableCell>
                      <TableCell align="right">
                        <Stack
                          direction="row"
                          spacing={1}
                          sx={{ justifyContent: "flex-end" }}
                        >
                          <Tooltip title="Edit">
                            <IconButton
                              size="small"
                              component={Link}
                              href={`/admin/songs/${song.slug}`}
                              aria-label={`Edit ${song.title}`}
                            >
                              <Pencil size={16} />
                            </IconButton>
                          </Tooltip>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Card>

      {songs.length > 0 && (
        <PaginationBar
          page={page}
          pageCount={pageCount}
          total={total}
          shown={songs.length}
          basePath="/admin/songs"
          params={{
            q: q || undefined,
            language,
            rights,
            seasons: pickedSeasons.length ? pickedSeasons.join(",") : undefined,
            parts: pickedParts.length ? pickedParts.join(",") : undefined,
            // Kept even for "title": a search with no chosen sort is ordered differently.
            sort: chosenSort,
            dir: dir === "asc" ? undefined : dir,
          }}
          label="songs"
        />
      )}
    </Stack>
  );
}
