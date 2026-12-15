import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Stack,
  Typography,
} from "@mui/material";
import { NotebookPen, Pencil, Plus } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { POST_CATEGORIES, postCategoryLabel } from "@/lib/blog";
import { oneParam, pageWindow, pickParam, type ListParam } from "@/lib/list-params";
import { formatDate } from "@/lib/utils";
import { DataToolbar } from "@/components/admin/data-toolbar";
import { NoMatches } from "@/components/admin/no-matches";
import { PaginationBar } from "@/components/admin/pagination-bar";
import { deletePost, togglePublish } from "./actions";

export const metadata: Metadata = { title: "Blog" };
export const dynamic = "force-dynamic";

const PER_PAGE = 8;

export default async function BlogAdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<"q" | "status" | "category" | "page", ListParam>>;
}) {
  const session = await requireSession("TECHNICAL");
  const sp = await searchParams;
  const q = oneParam(sp.q);
  const status = pickParam(sp.status, ["PUBLISHED", "DRAFT"]);
  const category = pickParam(sp.category, POST_CATEGORIES);

  const where: Prisma.PostWhereInput = {
    ...(status ? { status } : {}),
    ...(category ? { category } : {}),
    ...(q ? { OR: [{ title: { contains: q } }, { excerpt: { contains: q } }] } : {}),
  };
  const [total, everything] = await Promise.all([
    prisma.post.count({ where }),
    prisma.post.count(),
  ]);
  const { page, pageCount, skip, take } = pageWindow(sp.page, total, PER_PAGE);
  const posts = await prisma.post.findMany({
    where,
    orderBy: [{ status: "asc" }, { updatedAt: "desc" }, { id: "asc" }],
    include: { author: { select: { name: true } } },
    skip,
    take,
  });

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4">
          Blog
        </Typography>
        <Typography color="text.secondary">
          Events, reflections, patron saints and choir news.
        </Typography>
      </Box>

      {everything === 0 ? (
        <Card>
          <CardContent sx={{ textAlign: "center", py: 6 }}>
            <NotebookPen size={32} style={{ opacity: 0.35, margin: "0 auto" }} />
            <Typography sx={{ mt: 1, fontWeight: 600 }}>No posts yet</Typography>
            <Typography variant="body2" color="text.secondary">
              Write the first one and publish it when you are ready.
            </Typography>
            <Button
              component={Link}
              href="/admin/blog/new"
              sx={{ mt: 3 }}
              variant="contained"
              startIcon={<Plus size={16} />}
            >
              New post
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <DataToolbar
              basePath="/admin/blog"
              searchPlaceholder="Search title or excerpt"
              createHref="/admin/blog/new"
              createLabel="New post"
              dialogTitle="Filter posts"
              filters={[
                {
                  name: "status",
                  label: "Status",
                  anyLabel: "Any status",
                  options: [
                    { value: "PUBLISHED", label: "Published" },
                    { value: "DRAFT", label: "Draft" },
                  ],
                },
                {
                  name: "category",
                  label: "Category",
                  anyLabel: "Any category",
                  options: POST_CATEGORIES.map((c) => ({ value: c, label: postCategoryLabel(c) })),
                },
              ]}
            />
          </Card>

          {posts.length === 0 ? (
            <Card>
              <NoMatches label="posts" />
            </Card>
          ) : (
            <Stack spacing={1.5}>
              {posts.map((post) => (
                <Card key={post.id}>
                  <CardContent>
                    <Stack
                      direction={{ xs: "column", md: "row" }}
                      spacing={1.5}
                      sx={{ justifyContent: "space-between", alignItems: { md: "center" } }}
                    >
                      <Box sx={{ minWidth: 0 }}>
                        <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", gap: 1 }}>
                          <Typography variant="h6" sx={{ fontSize: "1.05rem" }}>
                            {post.title}
                          </Typography>
                          <Chip
                            size="small"
                            label={post.status}
                            color={post.status === "PUBLISHED" ? "success" : "default"}
                          />
                          <Chip size="small" variant="outlined" label={postCategoryLabel(post.category)} />
                        </Stack>
                        <Typography variant="caption" color="text.secondary">
                          {post.publishedAt
                            ? `Published ${formatDate(post.publishedAt)}`
                            : `Updated ${formatDate(post.updatedAt)}`}
                          {post.author?.name ? ` · ${post.author.name}` : ""}
                        </Typography>
                      </Box>

                      <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1 }}>
                        <Button
                          component={Link}
                          href={`/admin/blog/${post.id}`}
                          size="small"
                          variant="outlined"
                          startIcon={<Pencil size={14} />}
                        >
                          Edit
                        </Button>
                        {post.status === "PUBLISHED" && (
                          <Button
                            component={Link}
                            href={`/blog/${post.slug}`}
                            target="_blank"
                            size="small"
                          >
                            View
                          </Button>
                        )}
                        <form action={togglePublish}>
                          <input type="hidden" name="id" value={post.id} />
                          <Button type="submit" size="small">
                            {post.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                          </Button>
                        </form>
                        {session.role === "ADMIN" && (
                          <form action={deletePost}>
                            <input type="hidden" name="id" value={post.id} />
                            <Button type="submit" size="small" color="error">
                              Delete
                            </Button>
                          </form>
                        )}
                      </Stack>
                    </Stack>
                  </CardContent>
                </Card>
              ))}
            </Stack>
          )}

          {posts.length > 0 && (
            <PaginationBar
              page={page}
              pageCount={pageCount}
              total={total}
              shown={posts.length}
              basePath="/admin/blog"
              params={{ q, status, category }}
              label="posts"
            />
          )}
        </>
      )}
    </Stack>
  );
}
