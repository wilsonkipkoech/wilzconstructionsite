/**
 * Parsing and URL-building helpers for server-side list pages (search, filters, sort, pagination).
 * All values come from untrusted query strings, so everything is whitelisted / clamped here.
 */

export const PAGE_SIZES = [10, 25, 50] as const;
export const DEFAULT_PAGE_SIZE = 10;

export type RawSearchParams = Record<string, string | string[] | undefined>;
export type SortDir = "asc" | "desc";

export type ListParams<S extends string> = {
  q: string;
  page: number;
  pageSize: number;
  sort: S;
  dir: SortDir;
};

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function readParam(params: RawSearchParams, key: string) {
  return (first(params[key]) ?? "").trim();
}

export function parseListParams<S extends string>(
  params: RawSearchParams,
  options: { sorts: readonly S[]; defaultSort: S; defaultDir?: SortDir },
): ListParams<S> {
  const q = readParam(params, "q").slice(0, 100);
  const pageRaw = Number.parseInt(readParam(params, "page"), 10);
  const sizeRaw = Number.parseInt(readParam(params, "size"), 10);
  const sortRaw = readParam(params, "sort") as S;
  const dirRaw = readParam(params, "dir");
  return {
    q,
    page: Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1,
    pageSize: (PAGE_SIZES as readonly number[]).includes(sizeRaw) ? sizeRaw : DEFAULT_PAGE_SIZE,
    sort: options.sorts.includes(sortRaw) ? sortRaw : options.defaultSort,
    dir: dirRaw === "asc" || dirRaw === "desc" ? dirRaw : options.defaultDir ?? "desc",
  };
}

/** Clamp the requested page to the available range once the total is known. */
export function pageWindow(page: number, pageSize: number, total: number) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), pageCount);
  const skip = (current - 1) * pageSize;
  return { page: current, pageCount, skip, take: pageSize, from: total ? skip + 1 : 0, to: Math.min(skip + pageSize, total) };
}

/**
 * Build a link to the same list with some params changed. `null`/empty removes a param.
 * Defaults are dropped so URLs stay short.
 */
export function listHref(pathname: string, current: RawSearchParams, changes: Record<string, string | number | null | undefined>) {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(current)) {
    const v = first(value);
    if (v && key !== "success" && key !== "error") next.set(key, v);
  }
  for (const [key, value] of Object.entries(changes)) {
    if (value === null || value === undefined || value === "") next.delete(key);
    else next.set(key, String(value));
  }
  if (next.get("page") === "1") next.delete("page");
  if (next.get("size") === String(DEFAULT_PAGE_SIZE)) next.delete("size");
  const query = next.toString();
  return query ? `${pathname}?${query}` : pathname;
}

/** Page numbers to render, with `null` marking an ellipsis gap. */
export function pageNumbers(page: number, pageCount: number): (number | null)[] {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, i) => i + 1);
  const pages = new Set([1, pageCount, page - 1, page, page + 1]);
  const sorted = [...pages].filter(p => p >= 1 && p <= pageCount).sort((a, b) => a - b);
  const result: (number | null)[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) result.push(null);
    result.push(p);
  });
  return result;
}
