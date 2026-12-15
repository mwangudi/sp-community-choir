import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import {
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
  Tooltip,
  Typography,
} from "@mui/material";
import { Pencil } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { listPage } from "@/lib/server/search-list";
import { oneParam, pickParam, type ListParam } from "@/lib/list-params";
import { massPartLabel } from "@/lib/mass-parts";
import { VOICES } from "@/lib/validation";
import { formatDate } from "@/lib/utils";
import { ConfirmDelete } from "@/components/admin/confirm-delete";
import { DataToolbar } from "@/components/admin/data-toolbar";
import { NoMatches } from "@/components/admin/no-matches";
import { PaginationBar } from "@/components/admin/pagination-bar";
import { deleteMember } from "./actions";

export const metadata: Metadata = { title: "Members" };
export const dynamic = "force-dynamic";

const PER_PAGE = 25;

/**
 * A phone number as typed or stored in either style: "+254 712 345 678" and
 * "0712 345678" both give 254712345678 and 0712345678. Others stay as they are.
 */
function phoneForms(phone: string | null): [string | null, string | null] {
  const local = phone?.replace(/\D/g, "").match(/^(?:(?:00)?254)?0?([1-9]\d{8})$/)?.[1];
  return local ? [`254${local}`, `0${local}`] : [phone, null];
}

export default async function MembersPage({
  searchParams,
}: {
  searchParams: Promise<Record<"q" | "voice" | "status" | "consent" | "page", ListParam>>;
}) {
  await requireSession("TECHNICAL");
  const sp = await searchParams;
  const q = oneParam(sp.q);
  const pickedVoices = oneParam(sp.voice).split(",");
  const voices = VOICES.filter((v) => pickedVoices.includes(v));
  const status = pickParam(sp.status, ["active", "inactive"]);
  const consent = pickParam(sp.consent, ["given", "not-given"]);

  const where: Prisma.MemberWhereInput = {
    ...(voices.length ? { voice: { in: voices } } : {}),
    ...(status ? { isActive: status === "active" } : {}),
    ...(consent ? { mediaConsent: consent === "given" } : {}),
  };
  const orderBy: Prisma.MemberOrderByWithRelationInput[] = [
    { isActive: "desc" },
    { lastName: "asc" },
    { id: "asc" },
  ];
  const [{ rows: members, total, page, pageCount }, roster] = await Promise.all([
    listPage({
      q,
      page: sp.page,
      perPage: PER_PAGE,
      key: "id",
      count: () => prisma.member.count({ where }),
      rows: (window) => prisma.member.findMany({ where, orderBy, ...window }),
      candidates: () =>
        prisma.member.findMany({
          where,
          orderBy,
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            jumuiya: true,
          },
        }),
      fields: (m) => {
        const [international, local] = phoneForms(m.phone);
        // The name sits between the two forms: digits side by side would be
        // searched as one long number.
        return [international, m.firstName, m.lastName, local, m.jumuiya, m.email];
      },
      rowsByKey: (ids) => prisma.member.findMany({ where: { id: { in: ids } } }),
    }),
    prisma.member.count(),
  ]);

  return (
    <Stack spacing={6}>
      <Box>
        <Typography variant="h4">Members</Typography>
        <Typography color="text.secondary">{roster} on the roster.</Typography>
      </Box>

      <Card>
        {roster > 0 && (
          <>
            <DataToolbar
              basePath="/admin/members"
              searchPlaceholder="Search name, email, phone or jumuiya"
              createHref="/admin/members/new"
              createLabel="Add a member"
              dialogTitle="Filter members"
              filters={[
                {
                  name: "voice",
                  label: "Voice",
                  anyLabel: "Any voice",
                  multiple: true,
                  options: VOICES.map((v) => ({ value: v, label: massPartLabel(v) })),
                },
                {
                  name: "status",
                  label: "Status",
                  anyLabel: "Any status",
                  options: [
                    { value: "active", label: "Active" },
                    { value: "inactive", label: "Inactive" },
                  ],
                },
                {
                  name: "consent",
                  label: "Media consent",
                  anyLabel: "Given or not",
                  options: [
                    { value: "given", label: "Given" },
                    { value: "not-given", label: "Not given" },
                  ],
                },
              ]}
            />
            <Divider />
          </>
        )}
        {roster === 0 ? (
          <Box sx={{ textAlign: "center", py: 12 }}>
            <Typography>No members recorded yet</Typography>
            <Typography variant="body2" color="text.secondary">
              Add them here as the roster is confirmed.
            </Typography>
            <Button
              component={Link}
              href="/admin/members/new"
              sx={{ mt: 4 }}
              variant="contained"
            >
              Add the first one
            </Button>
          </Box>
        ) : members.length === 0 ? (
          <NoMatches label="members" />
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell>Voice</TableCell>
                  <TableCell>Jumuiya</TableCell>
                  <TableCell>Contact</TableCell>
                  <TableCell>Consent</TableCell>
                  <TableCell>Joined</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {members.map((m) => (
                  <TableRow key={m.id} hover>
                    <TableCell sx={{ fontWeight: 500 }}>
                      {m.firstName} {m.lastName}
                      {!m.isActive && (
                        <Chip size="small" label="Inactive" sx={{ ml: 2 }} />
                      )}
                    </TableCell>
                    <TableCell>{m.voice ? massPartLabel(m.voice) : "—"}</TableCell>
                    <TableCell>{m.jumuiya ?? "—"}</TableCell>
                    <TableCell>{m.email ?? m.phone ?? "—"}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        color={m.mediaConsent ? "success" : "default"}
                        variant={m.mediaConsent ? "filled" : "outlined"}
                        label={m.mediaConsent ? "Media OK" : "Not given"}
                      />
                    </TableCell>
                    <TableCell>{m.joinedOn ? formatDate(m.joinedOn) : "—"}</TableCell>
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
                            href={`/admin/members/${m.id}`}
                            aria-label={`Edit ${m.firstName} ${m.lastName}`}
                          >
                            <Pencil size={16} />
                          </IconButton>
                        </Tooltip>
                        <ConfirmDelete
                          action={deleteMember}
                          id={m.id}
                          name={`${m.firstName} ${m.lastName}`}
                        />
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Card>

      {members.length > 0 && (
        <PaginationBar
          page={page}
          pageCount={pageCount}
          total={total}
          shown={members.length}
          basePath="/admin/members"
          params={{ q, voice: voices.join(","), status, consent }}
          label="members"
        />
      )}
    </Stack>
  );
}
