import { readFile, realpath, stat } from "node:fs/promises";

import { isInside, resolvePath } from "./locations.ts";
import type { Fetched } from "./validated-cache.ts";

// The two ways to get the bytes of an image, each answering "unchanged" when what it holds is still current, and
// each refusing what is too large, too slow or not where it may be.

export const MAX_BYTES = 1_000_000;
const TIMEOUT_MS = 4000;
const MAX_REDIRECTS = 3;
const NOT_MODIFIED = 304;
const REDIRECTS = new Set([301, 302, 303, 307, 308]);
const WEB_URL = /^https?:\/\//iu;

/** The bytes of an image. */
export type Bytes = Uint8Array;

async function realLocation(file: string) {
  return resolvePath({
    base: "/",
    relative: await realpath(file)
  });
}

/**
 * The first of `candidates` that is a file, as its real path, so a link that leaves `folder` does not count.
 *
 * @param options - The candidates, and the folder they must stay in, or `null` for no limit.
 * @returns The file, or `null` when none qualifies.
 */
export async function findFile({ candidates, folder }: { candidates: readonly string[]; folder: string | null }) {
  const root = folder === null ? null : await realLocation(folder).catch(() => null);
  for (const candidate of candidates) {
    try {
      const real = await realLocation(candidate);
      const isOutside =
        folder !== null &&
        (root === null ||
          !isInside({
            folder: root,
            file: real
          }));
      const isFile = (await stat(real)).isFile();
      if (!isOutside && isFile) {
        return real;
      }
    } catch {
      // Not there: the next candidate may be
    }
  }

  return null;
}

/**
 * Reads a local image, unless it is unchanged since `previous` or larger than the limit.
 *
 * @param options - The file and what the cache already has of it.
 * @returns The bytes with the file's modification time and size as the validator, or `isUnchanged`.
 */
export async function readLocal({ file, previous }: { file: string; previous: { validator: string } | null }) {
  const { mtimeMs, size } = await stat(file);
  const validator = `${mtimeMs}:${size}`;
  if (previous?.validator === validator) {
    return { isUnchanged: true } as const satisfies Fetched<Bytes>;
  }

  if (size > MAX_BYTES) {
    throw new Error(`${file} is larger than ${MAX_BYTES} bytes`);
  }

  return {
    value: await readFile(file),
    validator
  } satisfies Fetched<Bytes>;
}

async function readBody({ response, controller }: { response: Response; controller: AbortController }) {
  const length = Number(response.headers.get("content-length") ?? 0);
  const reader = response.body?.getReader();
  const isUnusable = length > MAX_BYTES || !reader;
  if (isUnusable) {
    controller.abort();
    throw new Error("the response is too large or has no body");
  }

  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      return Buffer.concat(chunks);
    }

    total += value.length;

    if (total > MAX_BYTES) {
      controller.abort();
      throw new Error("the response is larger than the limit");
    }

    chunks.push(value);
  }
}

/** The one request of a download: the answer, or where it says to go next. */
async function requestOnce({
  target,
  previous,
  fetchImpl,
  controller
}: {
  target: string;
  previous: { validator: string } | null;
  fetchImpl: typeof fetch;
  controller: AbortController;
}) {
  if (!WEB_URL.test(target)) {
    throw new Error(`${target} is not an http or https URL`);
  }

  const response = await fetchImpl(target, {
    redirect: "manual",
    signal: controller.signal,
    headers: previous ? { "if-none-match": previous.validator } : {}
  });
  const isUnchanged = response.status === NOT_MODIFIED && previous;
  if (isUnchanged) {
    return { isUnchanged: true } as const satisfies Fetched<Bytes>;
  }

  if (REDIRECTS.has(response.status)) {
    const next = response.headers.get("location");
    if (next === null) {
      throw new Error("a redirect with no location");
    }

    return { redirectTo: new URL(next, target).href };
  }

  if (!response.ok) {
    throw new Error(`${target} answered ${response.status}`);
  }

  return {
    value: await readBody({
      response,
      controller
    }),
    validator: response.headers.get("etag") ?? response.headers.get("last-modified") ?? ""
  } satisfies Fetched<Bytes>;
}

/**
 * Downloads an image over http or https. Redirects are followed by hand, only to http or https, at most three; the
 * wait is bounded and so is the size, and an ETag from before is sent so an unchanged image is not sent again.
 *
 * @param options - The URL, what the cache has of it, and the `fetch` to use (a test passes its own).
 * @returns The bytes with the ETag (or the `Last-Modified`) as the validator, or `isUnchanged`.
 */
export async function readRemote({
  url,
  previous,
  fetchImpl = fetch
}: {
  url: string;
  previous: { validator: string } | null;
  fetchImpl?: typeof fetch;
}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    let target = url;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const answer = await requestOnce({
        target,
        previous,
        fetchImpl,
        controller
      });
      if (!("redirectTo" in answer)) {
        return answer;
      }

      target = answer.redirectTo;
    }

    throw new Error("too many redirects");
  } finally {
    clearTimeout(timer);
  }
}
