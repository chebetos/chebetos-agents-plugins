/**
 * Disk cache for pre-existing JSON Schemas (ADR 0015). A versioned URL is kept
 * forever; any other URL is stored with its download time and refreshed after
 * 7 days, falling back to the stale copy when the download fails.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const VERSION_SEGMENT = /^(v\d+|v?\d+\.\d+\.\d+)$/;

export interface SchemaCacheOptions {
  cacheDir: string;
  download?: (url: string) => Promise<string>;
  now?: () => number;
  warn?: (message: string) => void;
}

interface Entry {
  fetchedAt: number;
  schema: object;
}

/**
 * Tell whether a schema URL names a version, so its content never changes.
 *
 * @param url Absolute schema URL.
 * @returns True when a path segment is a version (`v2`, `1.0.0`, `v1.0.0`).
 */
export function isVersionedUrl(url: string): boolean {
  return new URL(url).pathname.split("/").some((segment) => VERSION_SEGMENT.test(segment));
}

const DOWNLOAD_TIMEOUT_MS = 10_000;

async function httpDownload(url: string): Promise<string> {
  const res = await fetch(url, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

function isObject(value: unknown): value is object {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseSchema(text: string): object {
  const value: unknown = JSON.parse(text);
  if (!isObject(value)) throw new Error("not a JSON object");
  return value;
}

function readEntry(file: string, versioned: boolean): Entry | undefined {
  if (!existsSync(file)) return undefined;
  try {
    const value = parseSchema(readFileSync(file, "utf8"));
    if (versioned) return { fetchedAt: 0, schema: value };
    const { fetchedAt, schema } = value as Partial<Entry>;
    if (typeof fetchedAt === "number" && isObject(schema)) return { fetchedAt, schema };
    return { fetchedAt: -Infinity, schema: value };
  } catch {
    return undefined;
  }
}

/**
 * Build a schema loader backed by `cacheDir`.
 *
 * @param options Cache directory and optional download, clock and warning hooks.
 * @returns A function that returns the schema of a URL.
 * @throws The returned function throws when there is no copy and the download fails.
 */
export function cachedFetchSchema(options: SchemaCacheOptions): (url: string) => Promise<object> {
  const { cacheDir, download = httpDownload, now = Date.now, warn = console.error } = options;
  return async (url) => {
    const versioned = isVersionedUrl(url);
    const file = join(cacheDir, `${createHash("sha256").update(url).digest("hex")}.json`);
    const cached = readEntry(file, versioned);
    if (cached && (versioned || now() - cached.fetchedAt <= MAX_AGE_MS)) return cached.schema;
    let schema: object;
    try {
      schema = parseSchema(await download(url));
    } catch (err) {
      if (cached) {
        warn(`warning: cannot refresh schema ${url}, using the cached copy (${String(err)})`);
        return cached.schema;
      }
      throw new Error(`cannot download schema ${url} and no cached copy exists (${String(err)})`);
    }
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(file, JSON.stringify(versioned ? schema : { fetchedAt: now(), schema }));
    return schema;
  };
}
