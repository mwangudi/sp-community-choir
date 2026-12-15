import type { Metadata } from "next";
import Link from "next/link";
import type { Announcement, Prisma } from "@prisma/client";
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
import { Link2, Megaphone, Pencil } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { listPage } from "@/lib/server/search-list";
import { oneParam, pickParam, type ListParam } from "@/lib/list-params";
import { formatDate } from "@/lib/utils";
import { ConfirmDelete } from "@/components/admin/confirm-delete";
import { DataToolbar } from "@/components/admin/data-toolbar";
import { NoMatches } from "@/components/admin/no-matches";
import { PaginationBar } from "@/components/admin/pagination-bar";
import { deleteAnnouncement, toggleAnnouncement } from "./actions";

export const metadata: Metadata = { title: "Announcements" };
export const dynamic = "force-dynamic";

/** Whether it is on the website right now, and why not if it isn't. */
function state(a: Announcement, now: Date) {
  if (!a.isActive) return { label: "Off", color: "default" as const };
  if (a.startsAt && a.startsAt > now) return { label: `From ${formatDate(a.startsAt)}`, color: "info" as const };
  if (a.endsAt && a.endsAt <= now) return { label: "Ended", color: "default" as const };
  return { label: "Showing", color: "success" as const };
}

const STATUSES = ["showing", "scheduled", "ended", "off"] as const;

/** The same rules as `state` above, for the database. */
function whereStatus(
  status: (typeof STATUSES)[number],
  now: Date,
): Prisma.AnnouncementWhereInput {
  const started = { OR: [{ startsAt: null }, { startsAt: { lte: now } }] };
  switch (status) {
    case "off":
      return { isActive: false };
    case "scheduled":
      return { isActive: true, startsAt: { gt: now } };
    case "ended":
      return { isActive: true, endsAt: { lte: now }, AND: [started] };
    case "showing":
      return {
        isActive: true,
        AND: [started, { OR: [{ endsAt: null }, { endsAt: { gt: now } }] }],
      };
  }
}

const PER_PAGE = 8;

export default async function AnnouncementsPage({
  searchParams,
}: {
  searchParams: Promise<Record<"q" | "status" | "page", ListParam>>;
}) {
  await requireSession("TECHNICAL");
  const sp = await searchParams;
  const q = oneParam(sp.q);
  const status = pickParam(sp.status, STATUSES);
  const now = new Date();

  const where: Prisma.AnnouncementWhereInput = status ? whereStatus(status, now) : {};
  const orderBy: Prisma.AnnouncementOrderByWithRelationInput[] = [
    { sortOrder: "asc" },
    { createdAt: "desc" },
    { id: "asc" },
  ];
  const [{ rows: announcements, total, page, pageCount }, everything] = await Promise.all([
    listPage({
      q,
      page: sp.page,
      perPage: PER_PAGE,
      key: "id",
      count: () => prisma.announcement.count({ where }),
      rows: (window) => prisma.announcement.findMany({ where, orderBy, ...window }),
      candidates: () =>
        prisma.announcement.findMany({
          where,
          orderBy,
          select: { id: true, message: true, linkLabel: true },
        }),
      fields: (a) => [a.message, a.linkLabel],
      rowsByKey: (ids) => prisma.announcement.findMany({ where: { id: { in: ids } } }),
    }),
    prisma.announcement.count(),
  ]);

  return (
    <Stack spacing={6}>
      <Box>
        <Typography variant="h4">Announcements</Typography>
        <Typography color="text.secondary">
          The news banner that scrolls under the website&apos;s main menu.
        </Typography>
      </Box>

      {everything === 0 ? (
        <Card>
          <CardContent sx={{ textAlign: "center", py: 12 }}>
            <Megaphone size={32} style={{ opacity: 0.35, margin: "0 auto" }} />
            <Typography sx={{ mt: 2 }}>No announcements — the banner is hidden</Typography>
            <Button
              component={Link}
              href="/admin/announcements/new"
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
              basePath="/admin/announcements"
              searchPlaceholder="Search announcements"
              createHref="/admin/announcements/new"
              createLabel="New announcement"
              dialogTitle="Filter announcements"
              filters={[
                {
                  name: "status",
                  label: "Status",
                  anyLabel: "Any status",
                  options: [
                    { value: "showing", label: "Showing" },
                    { value: "scheduled", label: "Scheduled" },
                    { value: "ended", label: "Ended" },
                    { value: "off", label: "Off" },
                  ],
                },
              ]}
            />
          </Card>

          {announcements.length === 0 ? (
            <Card>
              <NoMatches label="announcements" />
            </Card>
          ) : (
            <Stack spacing={4}>
              {announcements.map((a) => {
                const s = state(a, now);
                return (
                  <Card key={a.id}>
                    <CardContent>
                      <Stack
                        direction={{ xs: "column", md: "row" }}
                        spacing={4}
                        sx={{ justifyContent: "space-between", alignItems: { md: "center" } }}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Stack
                            direction="row"
                            spacing={2}
                            sx={{ alignItems: "center", flexWrap: "wrap", gap: 2, mb: 2 }}
                          >
                            <Chip size="small" color={s.color} label={s.label} />
                            {a.endsAt && s.label === "Showing" && (
                              <Typography variant="caption" color="text.secondary">
                                until {formatDate(a.endsAt)}
                              </Typography>
                            )}
                            <Typography variant="caption" color="text.secondary">
                              Order {a.sortOrder}
                            </Typography>
                          </Stack>
                          <Typography>{a.message}</Typography>
                          {a.href && (
                            <Stack direction="row" spacing={1} sx={{ mt: 1, alignItems: "center" }}>
                              <Link2 size={13} />
                              <Typography variant="caption" color="text.secondary" noWrap>
                                {a.linkLabel || "Details"} → {a.href}
                              </Typography>
                            </Stack>
                          )}
                        </Box>
                        <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexShrink: 0 }}>
                          <form action={toggleAnnouncement}>
                            <input type="hidden" name="id" value={a.id} />
                            <Button type="submit" size="small" variant="outlined">
                              {a.isActive ? "Turn off" : "Turn on"}
                            </Button>
                          </form>
                          <Tooltip title="Edit">
                            <IconButton
                              size="small"
                              component={Link}
                              href={`/admin/announcements/${a.id}`}
                              aria-label="Edit announcement"
                            >
                              <Pencil size={16} />
                            </IconButton>
                          </Tooltip>
                          <ConfirmDelete
                            action={deleteAnnouncement}
                            id={a.id}
                            name="this announcement"
                            adminOnly={false}
                          />
                        </Stack>
                      </Stack>
                    </CardContent>
                  </Card>
                );
              })}
            </Stack>
          )}

          {announcements.length > 0 && (
            <PaginationBar
              page={page}
              pageCount={pageCount}
              total={total}
              shown={announcements.length}
              basePath="/admin/announcements"
              params={{ q, status }}
              label="announcements"
            />
          )}
        </>
      )}
    </Stack>
  );
}
