import { readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

import { z } from "zod";

/** Names the status file of the `dev` run to the app's process, which waits on it for the host's swaps. */
export const DEV_STATUS_ENV = "INTELLIJ_SVELTE_DEV_STATUS";

/** A status older than this means the `dev` run that wrote it is gone: it writes every ten seconds. */
const STALE_AFTER_MS = 40_000;

/** What `dev` is doing; `tooling/crates/problem-feed/src/status.rs` writes the same names. */
const DevActivity = {
  WATCHING: "watching",
  BUILDING: "building"
} as const;

/** How an edit reached the app or IDE; `tooling/crates/problem-feed/src/applied.rs` writes the same names. */
const AppliedKind = {
  UPDATE: "update",
  RESTART: "restart",
  SWAP: "swap",
  DESCRIPTOR: "descriptor"
} as const;

const appliedSchema = z.object({
  time: z.string(),
  kind: z.enum([AppliedKind.UPDATE, AppliedKind.RESTART, AppliedKind.SWAP, AppliedKind.DESCRIPTOR]),
  summary: z.string()
});

/** Whether the plugin's app runs in a project; `tooling/crates/problem-feed/src/apps.rs` writes the same names. */
const AppState = {
  STARTING: "starting",
  RUNNING: "running",
  FAILED: "failed"
} as const;

const appSchema = z.object({
  project: z.string(),
  state: z.enum(AppState),
  protocol: z.string().nullish(),
  reason: z.string().nullish()
});

const statusSchema = z.object({
  plugin: z.string(),
  pid: z.number(),
  time: z.string(),
  activity: z.enum([DevActivity.WATCHING, DevActivity.BUILDING]),
  hostProtocol: z.string().nullable(),
  runningProtocol: z.string().nullish(),
  isAgentAlive: z.boolean(),
  lastSwap: z.string().nullable(),
  pending: z.string().nullable(),
  lastApplied: appliedSchema.nullish(),
  recent: z.array(appliedSchema).optional(),
  /** The app in each open project, as its host sees it: a swap that went well does not say that it runs. */
  apps: z.array(appSchema).optional()
});

/** The state of one `dev` run, as `dev` wrote it, and whether it still writes. */
export type DevStatus = z.infer<typeof statusSchema> & { isAlive: boolean };

/**
 * The status file of a plugin's `dev` run.
 *
 * @param root - The plugin's folder.
 * @returns The file `host-hot` writes.
 * @example
 *   const file = devStatusFile(process.cwd());
 */
export function devStatusFile(root: string) {
  return path.join(root, ".intellij-svelte", "dev", "status.json");
}

/**
 * Reads one status file.
 *
 * @param query - The `file` and the time it is read at, `now`.
 * @returns The status, or undefined when there is none or it does not parse.
 * @example
 *   const status = parseStatus({ file: devStatusFile(root), now: Date.now() });
 */
export function parseStatus({ file, now }: { file: string; now: number }) {
  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    return undefined;
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    // Read while `host-hot` replaced it
    return undefined;
  }

  const parsed = statusSchema.safeParse(json);
  if (!parsed.success) {
    return undefined;
  }

  const age = now - Date.parse(parsed.data.time);
  return {
    ...parsed.data,
    isAlive: age < STALE_AFTER_MS
  };
}

/**
 * The status of the `dev` run of a plugin, or of every plugin on this machine.
 *
 * @param query - The plugin folder, or `isAll` for the machine's folder of statuses.
 * @returns The statuses found, empty when no `dev` ever ran.
 * @example
 *   const [status] = readStatuses({ root: process.cwd(), isAll: false });
 */
export function readStatuses({ root, isAll }: { root: string; isAll: boolean }) {
  const now = Date.now();
  const folder = path.join(homedir(), ".intellij-svelte", "status");
  const files = isAll
    ? readdirSync(folder, { withFileTypes: true })
        .filter(entry => entry.isFile() && entry.name.endsWith(".json"))
        .map(entry => path.join(folder, entry.name))
    : [devStatusFile(root)];
  return files
    .map(file =>
      parseStatus({
        file,
        now
      })
    )
    .filter(status => status !== undefined);
}

/** Where the time of day starts and ends in an ISO timestamp (`2026-12-12T10:00:00.000Z`). */
const TIME_OF_DAY = {
  start: 11,
  end: 23
} as const;

/** One applied edit as an indented line under the status: its time of day, how it applied and what. */
function formatApplied(applied: z.infer<typeof appliedSchema>) {
  const timeOfDay = applied.time.slice(TIME_OF_DAY.start, TIME_OF_DAY.end) || applied.time;
  return `  ${timeOfDay} ${applied.kind} ${applied.summary}`;
}

/** The app of one project: a dead one is said loudly, with the first line of why. */
function formatApp({ project, state, reason }: z.infer<typeof appSchema>) {
  const isDown = state === AppState.FAILED;
  return isDown
    ? `app DOWN in ${project}: ${reason?.split("\n")[0] ?? "no reason given"}`
    : `app ${state} in ${project}`;
}

/**
 * What a person reads: whether `dev` is alive and what it is doing, then the edits it applied lately, oldest first,
 * one per line (or the last one alone, from a `dev` that keeps no recent list).
 *
 * @param status - A status from {@link readStatuses}.
 * @returns The text to print.
 * @example
 *   for (const status of readStatuses({ root: process.cwd(), isAll: false })) {
 *     console.log(formatStatus(status));
 *   }
 */
export function formatStatus(status: DevStatus) {
  const recent = status.recent ?? [];
  const hasRecent = recent.length > 0;
  const swap = status.lastSwap ?? "none yet";
  const applied =
    status.lastApplied && !hasRecent
      ? `, last applied ${status.lastApplied.summary} at ${status.lastApplied.time}`
      : "";
  const apps = (status.apps ?? []).map(app => `, ${formatApp(app)}`).join("");
  const waiting = status.pending === null ? "" : `, waiting: ${status.pending.split("\n")[0]}`;
  const alive = status.isAlive ? "alive" : `STOPPED (last seen ${status.time})`;
  const head = `${status.plugin}: ${alive}, ${status.activity}, host ${status.hostProtocol ?? "?"}, agent ${status.isAgentAlive ? "ok" : "absent"}, last swap ${swap}${apps}${applied}${waiting}`;
  return hasRecent ? [head, "recently applied:", ...recent.map(formatApplied)].join("\n") : head;
}
