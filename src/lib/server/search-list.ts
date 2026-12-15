import "server-only";

import { pageWindow, type ListParam } from "@/lib/list-params";
import { joinFields, makeMatcher } from "@/lib/search";

type Fields = Array<string | null | undefined>;

/**
 * One page of an admin list. Without a search the database does the paging. SQL
 * cannot express the search rule (`src/lib/search.ts`), so with one, only the
 * searched fields of every candidate are read and tested here, and then just the
 * rows on the page are loaded in full.
 */
export async function listPage<
  K extends string,
  Candidate extends Record<K, string>,
  Row extends Record<K, string>,
>({
  q,
  page: wanted,
  perPage,
  key,
  count,
  rows,
  candidates,
  fields,
  firstFields,
  rowsByKey,
}: {
  q: string;
  page: ListParam;
  perPage: number;
  /** The unique column rows are known by. */
  key: K;
  /** How many rows pass the filters, leaving the search aside. */
  count: () => Promise<number>;
  /** A page of those rows, in the list's order. */
  rows: (window: { skip: number; take: number }) => Promise<Row[]>;
  /** The key and searched fields of all those rows, in the same order. */
  candidates: () => Promise<Candidate[]>;
  fields: (row: Candidate) => Fields;
  /** When given, rows matching on these fields alone are listed before the rest. */
  firstFields?: (row: Candidate) => Fields;
  /** Full rows by key, in any order. */
  rowsByKey: (keys: string[]) => Promise<Row[]>;
}) {
  const matcher = makeMatcher(q);
  if (matcher.empty) {
    const total = await count();
    const { page, pageCount, skip, take } = pageWindow(wanted, total, perPage);
    return { rows: await rows({ skip, take }), total, page, pageCount };
  }

  const first: string[] = [];
  const rest: string[] = [];
  for (const row of await candidates()) {
    if (firstFields && matcher.test(joinFields(firstFields(row)))) first.push(row[key]);
    else if (matcher.test(joinFields(fields(row)))) rest.push(row[key]);
  }
  const keys = [...first, ...rest];
  const { page, pageCount, skip, take } = pageWindow(wanted, keys.length, perPage);
  const pageKeys = keys.slice(skip, skip + take);
  const found = new Map(
    (pageKeys.length ? await rowsByKey(pageKeys) : []).map((row) => [row[key] as string, row]),
  );
  return {
    rows: pageKeys.map((k) => found.get(k)).filter((row): row is Row => row !== undefined),
    total: keys.length,
    page,
    pageCount,
  };
}
