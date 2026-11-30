import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { z } from "zod";

import { HostPlace } from "#src/manifest/files.js";

/** What `dev` writes into the exchange folder to have the host apply the files on disk again. */
const REQUEST_FILE = "apply.json";
/** What the host answers, for the request of the same stamp (`host/.../dev/DevContributions.kt`). */
const ANSWER_FILE = "applied.json";
/** What the host writes the moment it reads a request, before it applies it once no modal dialog is open. */
const RECEIPT_FILE = "received.json";
const TIMING = {
  /** How long a host that runs takes to say it read a request; with no receipt by then, none of this version runs. */
  receiptMs: 15_000,
  /** How long a received request may wait for the IDE: a modal dialog (Settings) holds it until it closes. */
  applyMs: 600_000,
  /** When a received request still waits, `dev` says why once. */
  noticeMs: 3000,
  pollMs: 100
};
const RESOURCES_PREFIX = `${HostPlace.RESOURCES}/`;
const APP_PREFIX = `${HostPlace.APP}/`;

const receiptSchema = z.object({
  stamp: z.number()
});

const answerSchema = z.object({
  stamp: z.number(),
  registered: z.number(),
  disposed: z.number(),
  /** What applied, but not as fully as at start: a point that is not dynamic, an element the jar still holds. */
  notes: z.array(z.string()),
  /** What could not apply, each naming the element and the fix. */
  errors: z.array(z.string())
});

/** What the host did with one request. */
export type LiveApplyResult = z.infer<typeof answerSchema>;

function readJson<Shape extends z.ZodType>({ file, schema }: { file: string; schema: Shape }) {
  try {
    return existsSync(file) ? schema.safeParse(JSON.parse(readFileSync(file, "utf8"))).data : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Asks the sandbox's host to apply what changed on disk: it registers, disposes or re-registers the contributions
 * that differ, and reads its settings and icons again. Nothing is rebuilt and the plugin is not reloaded.
 *
 * @param options - The exchange folder the host watches, the host project's changed files, and what to say once
 *   when the IDE holds the request (a modal dialog is open).
 * @returns What the host did, or nothing when it did not answer (no host of this version runs).
 * @example
 *   const result = await applyLive({ exchange, changed: ["src/main/resources/intellij-svelte-dev.json"] });
 *   console.log(result === undefined ? "reloading instead" : `${result.registered} registered`);
 */
export async function applyLive({
  exchange,
  changed,
  onWaiting = () => {},
  timing = TIMING
}: {
  exchange: string;
  changed: readonly string[];
  onWaiting?: () => void;
  /** The waits, in milliseconds; a test makes them short. */
  timing?: typeof TIMING;
}) {
  const stamp = Date.now();
  const answer = path.join(exchange, ANSWER_FILE);
  const receipt = path.join(exchange, RECEIPT_FILE);
  const request = path.join(exchange, REQUEST_FILE);
  const pending = `${request}.tmp`;
  rmSync(answer, { force: true });
  rmSync(receipt, { force: true });
  // Renamed into place, so the host never reads half a request
  writeFileSync(
    pending,
    JSON.stringify({
      stamp,
      resources: changed
        .filter(file => file.startsWith(RESOURCES_PREFIX))
        .map(file => file.slice(RESOURCES_PREFIX.length)),
      appFiles: changed.filter(file => file.startsWith(APP_PREFIX)).map(file => file.slice(APP_PREFIX.length))
    })
  );
  renameSync(pending, request);
  let timeoutMs = timing.receiptMs;
  let isNoticed = false;
  for (let waited = 0; waited < timeoutMs; waited += timing.pollMs) {
    await delay(timing.pollMs);
    const result = readJson({
      file: answer,
      schema: answerSchema
    });
    if (result?.stamp === stamp) {
      return result;
    }

    const isReceived =
      readJson({
        file: receipt,
        schema: receiptSchema
      })?.stamp === stamp;
    if (isReceived) {
      timeoutMs = timing.applyMs;
    }

    const isHeld = isReceived && !isNoticed && waited >= timing.noticeMs;
    if (isHeld) {
      isNoticed = true;
      onWaiting();
    }
  }

  return undefined;
}

/**
 * The console lines for what the host applied.
 *
 * @param options - The host's answer and how long the whole edit took.
 * @returns The summary first, then a line per note and per error.
 */
export function describeLiveApply({ result, seconds }: { result: LiveApplyResult; seconds: string }) {
  const counts = [
    result.registered > 0 ? `${result.registered} registered` : "",
    result.disposed > 0 ? `${result.disposed} removed` : ""
  ].filter(Boolean);
  return {
    summary: `Applied live in ${seconds} s${counts.length > 0 ? `: ${counts.join(", ")}` : ""}`,
    notes: result.notes,
    errors: result.errors
  };
}
