import { spawnSync } from "node:child_process";
import { createHash, type Hash } from "node:crypto";
import { createWriteStream, existsSync, readdirSync } from "node:fs";
import { mkdir, rename, rm } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";

import { z } from "zod";

export const ideFetchSchema = z.strictObject({
  name: z.string(),
  version: z.string(),
  url: z.string(),
  checksumUrl: z.string(),
  folder: z.string()
});

/** The IDE archive to download, check and unpack: what the toolchain's `resolveIdeHome` asks for. */
export type IdeFetch = z.infer<typeof ideFetchSchema>;

const PRODUCT_INFO = "product-info.json";
const ARCHIVE_NAME = "ide-archive";
const EXTRACT_FOLDER = "extracted";
const SHA256_LENGTH = 64;

/** The folder inside `extracted` that holds the IDE: the folder itself, or its one child (`WebStorm 2026.3.1/`). */
function ideRoot({ extracted }: { extracted: string }) {
  const hasProductInfo = existsSync(path.join(extracted, PRODUCT_INFO));
  if (hasProductInfo) {
    return extracted;
  }

  const children = readdirSync(extracted, { withFileTypes: true }).filter(entry => entry.isDirectory());
  const [only] = children;
  const isSingleIde = children.length === 1 && only !== undefined;
  if (!isSingleIde) {
    return undefined;
  }

  const child = path.join(extracted, only.name);
  return existsSync(path.join(child, PRODUCT_INFO)) ? child : undefined;
}

/** Windows' own `tar.exe` reads zip as well; elsewhere `tar` reads the `.tar.gz`. */
function unpackWith() {
  const isWindows = process.platform === "win32";
  if (!isWindows) {
    return "tar";
  }

  return path.join(process.env["SystemRoot"] ?? "C:\\Windows", "System32", "tar.exe");
}

/**
 * The body's chunks, hashed as they pass on to the file.
 *
 * @param options - The response body and the hash it feeds.
 * @yields Each chunk of the body.
 */
async function* hashed({ body, hash }: { body: ReadableStream<Uint8Array>; hash: Hash }) {
  const reader = body.getReader();
  let chunk = await reader.read();
  while (!chunk.done) {
    hash.update(chunk.value);
    yield chunk.value;
    chunk = await reader.read();
  }
}

async function download({ url, file }: { url: string; file: string }) {
  const response = await fetch(url);
  const body = response.body;
  if (!response.ok || body === null) {
    throw new Error(
      `Could not download ${url} (${response.status}): pass an installed IDE with --ide <folder> or set INTELLIJ_SVELTE_IDE_HOME`
    );
  }

  const hash = createHash("sha256");
  await pipeline(
    hashed({
      body,
      hash
    }),
    createWriteStream(file)
  );
  return hash.digest("hex");
}

async function publishedChecksum({ url }: { url: string }) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(
      `Could not read the checksum ${url} (${response.status}): pass an installed IDE with --ide <folder>`
    );
  }

  const [digest = ""] = (await response.text()).trim().split(/\s+/);
  const isDigest = digest.length === SHA256_LENGTH;
  if (!isDigest) {
    throw new Error(`${url} holds no SHA-256: pass an installed IDE with --ide <folder>`);
  }

  return digest.toLowerCase();
}

/**
 * Downloads the IDE archive, checks it against the SHA-256 JetBrains publishes beside it, and unpacks it into
 * `folder`, so a build with no IDE installed (a CI runner) still has a platform to build against. A run that finds
 * `folder` already made keeps it.
 *
 * @example
 *   await fetchIde({ ide: answer.fetch });
 *
 * @param options - The fetch the toolchain asked for.
 * @throws {Error} When the download, the checksum or the unpacking fails, naming `--ide` as the way out.
 */
export async function fetchIde({ ide }: { ide: IdeFetch }) {
  const partial = `${ide.folder}.partial-${process.pid}`;
  const extracted = path.join(partial, EXTRACT_FOLDER);
  await rm(partial, {
    recursive: true,
    force: true
  });
  await mkdir(extracted, { recursive: true });
  console.log(`Fetching ${ide.name} ${ide.version} (no IDE found) from ${ide.url}`);
  try {
    const file = path.join(partial, ARCHIVE_NAME);
    const [expected, actual] = await Promise.all([
      publishedChecksum({ url: ide.checksumUrl }),
      download({
        url: ide.url,
        file
      })
    ]);
    const isIntact = expected === actual;
    if (!isIntact) {
      throw new Error(
        `${ide.url} does not match its published checksum: try again, or pass an installed IDE with --ide <folder>`
      );
    }

    const unpacked = spawnSync(unpackWith(), ["-xf", file, "-C", extracted], { stdio: "inherit" });
    if (unpacked.status !== 0) {
      throw new Error(`Could not unpack ${ide.url}: pass an installed IDE with --ide <folder>`);
    }

    const root = ideRoot({ extracted });
    if (root === undefined) {
      throw new Error(`${ide.url} holds no ${PRODUCT_INFO}: pass an installed IDE with --ide <folder>`);
    }

    await mkdir(path.dirname(ide.folder), { recursive: true });
    const isMade = existsSync(path.join(ide.folder, PRODUCT_INFO));
    if (!isMade) {
      await rename(root, ide.folder);
    }

    console.log(`Fetched ${ide.name} ${ide.version} into ${ide.folder}`);
  } finally {
    await rm(partial, {
      recursive: true,
      force: true
    });
  }
}
