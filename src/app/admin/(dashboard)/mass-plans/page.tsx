import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { BookOpen, CalendarDays, Download, Pencil, Printer } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { listPage } from "@/lib/server/search-list";
import { oneParam, pickParam, type ListParam } from "@/lib/list-params";
import { massPartLabel } from "@/lib/mass-parts";
import { makeMatcher } from "@/lib/search";
import { formatDate, todayUtc } from "@/lib/utils";
import { SEASONS } from "@/lib/validation";
import { ConfirmDelete } from "@/components/admin/confirm-delete";
import { DataToolbar } from "@/components/admin/data-toolbar";
import { NoMatches } from "@/components/admin/no-matches";
import { PaginationBar } from "@/components/admin/pagination-bar";
import { deleteMassPlan, togglePlanStatus } from "./actions";

export const metadata: Metadata = { title: "Mass plans" };
export const dynamic = "force-dynamic";

// Each card lists a full order of service, so keep the page short.
const PER_PAGE = 10;

/** The next Sunday plan from today on, else the latest past one; null when there are none. */
async function currentPlan(today: Date) {
  const select = { id: true, date: true, season: true, setting: true, year: true };
  return (
    (await prisma.massPlan.findFirst({
      where: { kind: "SUNDAY", date: { gte: today } },
      orderBy: [{ date: "asc" }, { id: "asc" }],
      select,
    })) ??
    (await prisma.massPlan.findFirst({
      where: { kind: "SUNDAY", date: { lt: today } },
      orderBy: [{ date: "desc" }, { id: "asc" }],
      select,
    }))
  );
}

function SummaryCard({
  icon,
  label,
  value,
  chip,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  chip?: React.ReactNode;
}) {
  return (
    <Card>
      <CardContent
        sx={{ display: "flex", alignItems: "center", gap: 3, py: 3 }}
      >
        <Box
          sx={{
            display: "grid",
            placeItems: "center",
            width: 38,
            height: 38,
            borderRadius: 2,
            bgcolor: "action.hover",
            color: "primary.main",
            flexShrink: 0,
          }}
        >
          {icon}
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5 }}
          >
            {label}
          </Typography>
          <Typography noWrap sx={{ fontWeight: 600 }}>
            {value}
          </Typography>
        </Box>
        {chip}
      </CardContent>
    </Card>
  );
}

export default async function MassPlansPage({
  searchParams,
}: {
  searchParams: Promise<
    Record<"q" | "status" | "when" | "year" | "season" | "page", ListParam>
  >;
}) {
  await requireSession("TECHNICAL");

  const sp = await searchParams;
  const q = oneParam(sp.q);
  const status = pickParam(sp.status, ["draft", "published"]);
  const when = pickParam(sp.when, ["upcoming", "past"]);
  const year = pickParam(sp.year, ["A", "B", "C"]);
  const season = pickParam(sp.season, SEASONS);
  const today = todayUtc();

  const where: Prisma.MassPlanWhereInput = {
    kind: "SUNDAY",
    ...(status ? { status: status === "published" ? "PUBLISHED" : "DRAFT" } : {}),
    ...(when ? { date: when === "upcoming" ? { gte: today } : { lt: today } } : {}),
    ...(year ? { year } : {}),
    ...(season ? { season } : {}),
  };
  const orderBy: Prisma.MassPlanOrderByWithRelationInput[] = [{ date: "desc" }, { id: "asc" }];
  const include = { items: { orderBy: { sortOrder: "asc" as const } } };
  const matcher = makeMatcher(q);
  const [{ rows: plans, total, page, pageCount }, next] = await Promise.all([
    listPage({
      q,
      page: sp.page,
      perPage: PER_PAGE,
      key: "id",
      count: () => prisma.massPlan.count({ where }),
      rows: (window) => prisma.massPlan.findMany({ where, orderBy, include, ...window }),
      candidates: () =>
        prisma.massPlan.findMany({
          where,
          orderBy,
          select: {
            id: true,
            name: true,
            setting: true,
            leader: true,
            date: true,
            items: { select: { song: true } },
          },
        }),
      // Either one song matches by itself, or the plan's own details do. Put
      // together, "Psalm 16" would find a plan for the 16th with another psalm,
      // and so give the wrong answer to "when did we last sing this?".
      fields: (p) => {
        const hit = p.items.find((i) => matcher.test(i.song));
        return hit ? [hit.song] : [p.name, p.setting, p.leader, formatDate(p.date)];
      },
      rowsByKey: (ids) => prisma.massPlan.findMany({ where: { id: { in: ids } }, include }),
    }),
    currentPlan(today),
  ]);

  return (
    <Stack spacing={6}>
      <Box>
        <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
          <Typography variant="h4">Mass plans</Typography>
          {next?.season && (
            <Chip
              size="small"
              label={next.season.replace(/_/g, " ")}
              sx={{ textTransform: "uppercase", fontSize: 11, fontWeight: 700 }}
            />
          )}
        </Stack>
        <Typography color="text.secondary">
          The order of service for each Sunday.
        </Typography>
      </Box>

      {next && (
        <Box
          sx={{
            display: "grid",
            gap: 4,
            gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" },
          }}
        >
          <SummaryCard
            icon={<CalendarDays size={18} />}
            label="Active setting"
            value={next.setting ?? "Not set"}
            chip={<Chip size="small" color="success" label="Current" />}
          />
          <SummaryCard
            icon={<BookOpen size={18} />}
            label="Liturgical lectionary"
            value={next.year ? `Cycle Year ${next.year}` : "Not set"}
            chip={
              next.year && <Chip size="small" color="warning" label={`Year ${next.year}`} />
            }
          />
          <SummaryCard
            icon={<Printer size={18} />}
            label="Worship leaflet"
            value={`Ready for ${formatDate(next.date)}`}
            chip={
              <Tooltip title="Open the worship aid">
                <IconButton
                  size="small"
                  component={Link}
                  href={`/admin/worship-aid/${next.id}`}
                  aria-label="Open the worship aid"
                >
                  <Download size={16} />
                </IconButton>
              </Tooltip>
            }
          />
        </Box>
      )}

      {next && (
        <Card>
          <DataToolbar
            basePath="/admin/mass-plans"
            searchPlaceholder="Search name, song, setting, leader or date"
            createHref="/admin/mass-plans/new"
            createLabel="New plan"
            dialogTitle="Filter Mass plans"
            filters={[
              {
                name: "status",
                label: "Status",
                anyLabel: "Any status",
                options: [
                  { value: "draft", label: "Draft" },
                  { value: "published", label: "Published" },
                ],
              },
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
                name: "year",
                label: "Lectionary year",
                anyLabel: "Any year",
                options: ["A", "B", "C"].map((y) => ({ value: y, label: `Year ${y}` })),
              },
              {
                name: "season",
                label: "Season",
                anyLabel: "Any season",
                options: SEASONS.map((s) => ({ value: s, label: massPartLabel(s) })),
              },
            ]}
          />
        </Card>
      )}

      {!next ? (
        <Card>
          <CardContent sx={{ textAlign: "center", py: 12 }}>
            <CalendarDays size={32} style={{ opacity: 0.35, margin: "0 auto" }} />
            <Typography sx={{ mt: 2 }}>No plans yet</Typography>
            <Button
              component={Link}
              href="/admin/mass-plans/new"
              sx={{ mt: 3 }}
              variant="contained"
            >
              Create the first one
            </Button>
          </CardContent>
        </Card>
      ) : plans.length === 0 ? (
        <Card>
          <NoMatches label="plans" />
        </Card>
      ) : (
        <Stack spacing={4}>
          {plans.map((plan) => (
            <Card key={plan.id}>
              <CardContent>
                <Stack
                  direction={{ xs: "column", md: "row" }}
                  spacing={2}
                  sx={{ justifyContent: "space-between", alignItems: { md: "center" } }}
                >
                  <Box>
                    <Stack direction="row" spacing={2} sx={{ alignItems: "center", flexWrap: "wrap", gap: 2 }}>
                      <Typography variant="h6">{plan.name}</Typography>
                      <Chip
                        size="small"
                        label={plan.status}
                        color={plan.status === "PUBLISHED" ? "success" : "default"}
                      />
                      {plan.year && (
                        <Chip size="small" variant="outlined" label={`Year ${plan.year}`} />
                      )}
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                      {formatDate(plan.date)}
                      {plan.setting ? ` · ${plan.setting}` : ""}
                      {plan.leader ? ` · ${plan.leader}` : ""}
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
                    <Button
                      component={Link}
                      href={`/admin/worship-aid/${plan.id}`}
                      size="small"
                      variant="outlined"
                      color="inherit"
                      startIcon={<Printer size={15} />}
                    >
                      Worship aid
                    </Button>
                    <form action={togglePlanStatus}>
                      <input type="hidden" name="id" value={plan.id} />
                      <Button type="submit" size="small" variant="outlined">
                        {plan.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                      </Button>
                    </form>
                    <Tooltip title="Edit">
                      <IconButton
                        size="small"
                        component={Link}
                        href={`/admin/mass-plans/${plan.id}`}
                        aria-label={`Edit ${plan.name}`}
                      >
                        <Pencil size={16} />
                      </IconButton>
                    </Tooltip>
                    <ConfirmDelete
                      action={deleteMassPlan}
                      id={plan.id}
                      name={plan.name}
                      note="The plan and its order of service are removed."
                    />
                  </Stack>
                </Stack>

                <Box
                  sx={{
                    mt: 4,
                    p: 3,
                    borderRadius: 2,
                    bgcolor: "action.hover",
                    display: "grid",
                    columnGap: 10,
                    gridTemplateColumns: { xs: "1fr", md: "repeat(2, 1fr)" },
                  }}
                >
                  {plan.items.map((item) => (
                    <Stack
                      key={item.id}
                      direction="row"
                      spacing={3}
                      sx={{
                        justifyContent: "space-between",
                        alignItems: "baseline",
                        py: 1,
                        borderBottom: 1,
                        borderColor: "divider",
                      }}
                    >
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{
                          fontWeight: 700,
                          textTransform: "uppercase",
                          letterSpacing: 0.5,
                          flexShrink: 0,
                        }}
                      >
                        {massPartLabel(item.part)}
                      </Typography>
                      <Typography variant="body2" sx={{ textAlign: "right" }}>
                        {item.song}
                      </Typography>
                    </Stack>
                  ))}
                </Box>
              </CardContent>
            </Card>
          ))}
        </Stack>
      )}

      {plans.length > 0 && (
        <PaginationBar
          page={page}
          pageCount={pageCount}
          total={total}
          shown={plans.length}
          basePath="/admin/mass-plans"
          params={{ q, status, when, year, season }}
          label="plans"
        />
      )}
    </Stack>
  );
}
