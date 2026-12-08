import { beforeEach, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cachedFetchSchema, isVersionedUrl } from "./schema-cache.ts";

const DAY = 24 * 60 * 60 * 1000;
const VERSIONED = "https://example.com/schemas/1.0.0/a.schema.json";
const UNVERSIONED = "https://example.com/schemas/a.schema.json";

let cacheDir: string;
let clock: number;
let calls: number;
let body: string | Error;
let warnings: string[];

beforeEach(() => {
  cacheDir = mkdtempSync(join(tmpdir(), "schema-cache-"));
  clock = 0;
  calls = 0;
  body = '{"title":"first"}';
  warnings = [];
});

const load = (url: string) =>
  cachedFetchSchema({
    cacheDir,
    now: () => clock,
    warn: (message) => warnings.push(message),
    download: async () => {
      calls += 1;
      if (body instanceof Error) throw body;
      return body;
    },
  })(url);

test("recognises versioned URLs by a version path segment", () => {
  expect(isVersionedUrl(VERSIONED)).toBe(true);
  expect(isVersionedUrl("https://example.com/v2/a.json")).toBe(true);
  expect(isVersionedUrl(UNVERSIONED)).toBe(false);
  expect(isVersionedUrl("https://v1.example.com/a.json?v=1.0.0")).toBe(false);
});

test("keeps a versioned schema forever", async () => {
  await load(VERSIONED);
  clock = 365 * DAY;
  body = '{"title":"second"}';

  expect(await load(VERSIONED)).toEqual({ title: "first" });
  expect(calls).toBe(1);
});

test("reuses an unversioned schema for 7 days", async () => {
  await load(UNVERSIONED);
  clock = 7 * DAY;
  body = '{"title":"second"}';

  expect(await load(UNVERSIONED)).toEqual({ title: "first" });
  expect(calls).toBe(1);
});

test("refetches an unversioned schema older than 7 days", async () => {
  await load(UNVERSIONED);
  clock = 7 * DAY + 1;
  body = '{"title":"second"}';

  expect(await load(UNVERSIONED)).toEqual({ title: "second" });
});

test("uses the stale copy and warns when the refetch fails", async () => {
  await load(UNVERSIONED);
  clock = 8 * DAY;
  body = new Error("offline");

  expect(await load(UNVERSIONED)).toEqual({ title: "first" });
  expect(warnings.join()).toContain(UNVERSIONED);
});

test("treats a copy without timestamp as stale", async () => {
  const name = `${createHash("sha256").update(UNVERSIONED).digest("hex")}.json`;
  writeFileSync(join(cacheDir, name), '{"title":"old"}');

  expect(await load(UNVERSIONED)).toEqual({ title: "first" });
});

test("fails naming the URL when there is no network and no copy", async () => {
  body = new Error("offline");

  await expect(load(VERSIONED)).rejects.toThrow(VERSIONED);
});

test("rejects a response that is not a schema object and does not cache it", async () => {
  body = "[1]";
  await expect(load(VERSIONED)).rejects.toThrow("not a JSON object");
  body = '{"title":"first"}';

  expect(await load(VERSIONED)).toEqual({ title: "first" });
});
