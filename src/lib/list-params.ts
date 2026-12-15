/** A query-string value as Next hands it over: repeated keys arrive as an array. */
export type ListParam = string | string[] | undefined;

export function oneParam(value: ListParam): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

/** The value when it is one of the allowed ones, else undefined. */
export function pickParam<T extends string>(value: ListParam, allowed: readonly T[]): T | undefined {
  const v = oneParam(value);
  return allowed.find((a) => a === v);
}

/** Clamps `?page=` to a page that exists. */
export function pageWindow(value: ListParam, total: number, perPage: number) {
  const pageCount = Math.max(1, Math.ceil(total / perPage));
  const page = Math.min(Math.max(Math.floor(Number(oneParam(value))) || 1, 1), pageCount);
  return { page, pageCount, skip: (page - 1) * perPage, take: perPage };
}
