import { describe, expect, it } from "vitest";
import { listHref, pageNumbers, pageWindow, parseListParams } from "@/lib/list-params";

const sorts = ["date", "material"] as const;

describe("parseListParams", () => {
  it("applies defaults for empty params", () => {
    expect(parseListParams({}, { sorts, defaultSort: "date" })).toEqual({ q: "", page: 1, pageSize: 10, sort: "date", dir: "desc" });
  });
  it("whitelists sort, direction and page size", () => {
    const parsed = parseListParams({ sort: "password", dir: "sideways", size: "999", page: "-3" }, { sorts, defaultSort: "date" });
    expect(parsed).toMatchObject({ sort: "date", dir: "desc", pageSize: 10, page: 1 });
  });
  it("accepts valid values and trims search", () => {
    const parsed = parseListParams({ q: "  cement ", sort: "material", dir: "asc", size: "25", page: "3" }, { sorts, defaultSort: "date" });
    expect(parsed).toEqual({ q: "cement", page: 3, pageSize: 25, sort: "material", dir: "asc" });
  });
  it("uses the first value of repeated params and caps search length", () => {
    const parsed = parseListParams({ q: ["a".repeat(200), "b"] }, { sorts, defaultSort: "date" });
    expect(parsed.q).toHaveLength(100);
  });
});

describe("pageWindow", () => {
  it("clamps an out-of-range page to the last page", () => {
    expect(pageWindow(9, 10, 23)).toEqual({ page: 3, pageCount: 3, skip: 20, take: 10, from: 21, to: 23 });
  });
  it("handles an empty result set", () => {
    expect(pageWindow(1, 10, 0)).toMatchObject({ page: 1, pageCount: 1, skip: 0, from: 0, to: 0 });
  });
});

describe("listHref", () => {
  it("merges changes, drops defaults and transient notices", () => {
    expect(listHref("/materials", { q: "sand", page: "2", success: "added" }, { sort: "material", page: 1 })).toBe("/materials?q=sand&sort=material");
  });
  it("removes params set to null", () => {
    expect(listHref("/materials", { q: "sand", phase: "p1" }, { q: null })).toBe("/materials?phase=p1");
  });
});

describe("pageNumbers", () => {
  it("lists all pages when there are few", () => {
    expect(pageNumbers(2, 4)).toEqual([1, 2, 3, 4]);
  });
  it("inserts gaps around the current page", () => {
    expect(pageNumbers(6, 12)).toEqual([1, null, 5, 6, 7, null, 12]);
  });
});
