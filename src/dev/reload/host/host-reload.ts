// The pure parts of reloading the host without restarting the IDE: what a change to the generated host project needs,
// how edits that arrive while a build runs are gathered, and how a Kotlin compile error is read out of Gradle's output.

import { HostPlace } from "#src/manifest/files.js";
import { DEV_CONTRIBUTIONS_FILE, HOST_PROPERTIES_FILE, PLUGIN_XML_FILE } from "#src/pipeline/host/host-contract.js";
import { LSP_FOLDER } from "#src/shims/lsp.js";
import { TEXTMATE_FOLDER } from "#src/shims/textmate.js";

/** What the running IDE needs after the host project changed. */
export const ReloadAction = {
  /** Nothing the IDE runs changed. */
  NONE: "none",
  /** The plugin is rebuilt into the sandbox and the IDE reloads it as a dynamic plugin. */
  RELOAD: "reload",
  /** Only theme files changed: the host applies them on screen, with no rebuild. */
  LIVE: "live",
  /** Only the host's code changed: its classes are swapped into the running plugin, which is not reloaded. */
  SWAP: "swap",
  /**
   * The descriptor's contributions, the host's settings or its icons changed: the running host registers, disposes or
   * reads them again from disk, with no rebuild (`host/.../dev/DevContributions.kt`).
   */
  APPLY: "apply",
  /** The IDE cannot swap the change in; the reason says why. */
  RESTART: "restart"
} as const;

const DESCRIPTOR_FILE = `${HostPlace.RESOURCES}/${PLUGIN_XML_FILE}`;
const LIVE_FILE = /^src\/main\/resources\/(?:themes\/[^/]+\.theme\.json|colorSchemes\/[^/]+\.xml)$/u;

const CODE_FILE = /^src\/main\/(?:kotlin|java)\//u;
/** The build's settings: what they change for a development run is the compile's classpath (`bundledPlugins`). */
const COMPILE_SETTINGS = "gradle.properties";
/** The jar's own descriptor, the contributions the host registers, and the host's settings. */
const APPLIED_FILES: ReadonlySet<string> = new Set(
  [DEV_CONTRIBUTIONS_FILE, HOST_PROPERTIES_FILE].map(file => `${HostPlace.RESOURCES}/${file}`)
);
/** The jar's descriptors: plugin.xml and an optional dependency's, whose contributions the host registers itself. */
const APPLIED_DESCRIPTOR = /^src\/main\/resources\/META-INF\/[^/]+\.xml$/u;
/** A language's TextMate grammar or server, which the host reloads from the host project's `app` folder. */
const LANGUAGE_FOLDERS = [TEXTMATE_FOLDER, LSP_FOLDER].map(folder => `${folder}/`);
/** An image the host reads from disk in a development run (an icon). */
const APPLIED_IMAGE = /^src\/main\/resources\/.+\.(?:svg|png)$/u;

/** What the compile of the host reads: its sources, and the plugins on its classpath; the result is swapped in. */
function isCodeFile(file: string) {
  return CODE_FILE.test(file) || file === COMPILE_SETTINGS;
}

/** A file a running host of a development run applies when told to (`DevContributions.kt`). */
function isAppliedFile({ file, liveResources }: { file: string; liveResources: ReadonlySet<string> }) {
  return (
    liveResources.has(file) ||
    APPLIED_FILES.has(file) ||
    APPLIED_DESCRIPTOR.test(file) ||
    APPLIED_IMAGE.test(file) ||
    LANGUAGE_FOLDERS.some(folder => file.startsWith(folder))
  );
}

/** A file a running host reads again by itself (`DevThemeApplier.kt`): a theme and its colour scheme. */
function isLiveFile(file: string) {
  return LIVE_FILE.test(file);
}
const EXTENSIONS_BLOCK = /<extensions\s+defaultExtensionNs="([^"]+)">([\s\S]*?)<\/extensions>/gu;
// `element()` writes a plugin's descriptor with its extensions one level inside `<extensions>`.
const EXTENSION_NAME = /^ {4}<([\w.-]+)/gmu;
const EXTENSION_POINTS = /<extensionPoints>[\s\S]*?<\/extensionPoints>/gu;
const DEPENDS_FACT = /<depends[^>]*>[^<]*<\/depends>/gu;
const ROOT_FACTS: readonly (readonly [string, RegExp])[] = [
  ["its id", /<id>([^<]*)<\/id>/gu],
  ["the IDE versions it supports", /<idea-version[^>]*\/>/gu],
  ["the plugins it depends on", DEPENDS_FACT],
  // A reload too: the IDE loads the plugin again from the descriptor it read at start (`DynamicPluginVfsListener`),
  // and reading a new one is internal API
  ["the extension points it declares", EXTENSION_POINTS]
];

/** A descriptor but for its dependencies and the space they leave. */
function withoutDependencies(descriptor: string) {
  return descriptor.replace(DEPENDS_FACT, "").replace(/\s+/gu, "");
}

function factsOf({ descriptor, pattern }: { descriptor: string; pattern: RegExp }) {
  return [...descriptor.matchAll(pattern)].map(([text]) => text).toSorted();
}

function extensionNames(descriptor: string) {
  const names = new Set<string>();
  for (const [, namespace, body = ""] of descriptor.matchAll(EXTENSIONS_BLOCK)) {
    for (const [, name] of body.matchAll(EXTENSION_NAME)) {
      names.add(`${namespace}.${name}`);
    }
  }

  return names;
}

function describeChange({
  before,
  after,
  subject
}: {
  before: readonly string[];
  after: readonly string[];
  subject: string;
}) {
  const isSame = before.length === after.length && before.every((text, index) => text === after[index]);
  return isSame ? undefined : `${subject} changed`;
}

/**
 * Why a change to the descriptor cannot be applied to the running IDE: the
 * platform reads a plugin's identity, its dependencies and its extension
 * points once, and only an extension of a point declared dynamic can be added
 * or removed while the IDE runs.
 *
 * @param options - The descriptor before and after, and whether an extension point (`com.intellij.toolWindow`) is not dynamic.
 * @returns The reason, or nothing when the IDE can reload the plugin.
 */
export function descriptorRestartReason({
  before,
  after,
  isNonDynamic = () => false,
  isDependencyLinked = false
}: {
  before: string;
  after: string;
  isNonDynamic?: (extensionPoint: string) => boolean;
  /** The jar already depends on every plugin a dependency could name (`withOptionalDependencies`). */
  isDependencyLinked?: boolean;
}) {
  const facts = isDependencyLinked ? ROOT_FACTS.filter(([, pattern]) => pattern !== DEPENDS_FACT) : ROOT_FACTS;
  for (const [subject, pattern] of facts) {
    const reason = describeChange({
      before: factsOf({
        descriptor: before,
        pattern
      }),
      after: factsOf({
        descriptor: after,
        pattern
      }),
      subject
    });
    if (reason !== undefined) {
      return `${reason} in plugin.xml, and the IDE reads that only at start`;
    }
  }

  const earlier = extensionNames(before);
  const later = extensionNames(after);
  const changed = [...earlier.symmetricDifference(later)].filter(isNonDynamic);
  if (changed.length > 0) {
    return `plugin.xml adds or removes ${changed.join(", ")}, which the IDE does not allow while it runs`;
  }

  return undefined;
}

/**
 * Whether the extension points the plugin declares changed. A live apply cannot take that: the IDE binds a plugin's
 * own points to its class loader as the plugin loads, and registers one at run time only for tests, with no class
 * loader of the plugin behind it.
 */
function isPointsEdit({ before, after }: { before: string; after: string }) {
  const change = describeChange({
    before: factsOf({
      descriptor: before,
      pattern: EXTENSION_POINTS
    }),
    after: factsOf({
      descriptor: after,
      pattern: EXTENSION_POINTS
    }),
    subject: "the extension points the plugin declares"
  });
  return change !== undefined;
}

/** The host project's files by path, each with a digest of its content. */
export type HostSnapshot = ReadonlyMap<string, string>;

/**
 * What the IDE needs to take the new host project, from two snapshots of it
 * and the descriptor texts.
 *
 * @param options - The snapshots and descriptors before and after, the restart test of `descriptorRestartReason`, and
 *   whether a host that applies contributions live runs (a sandbox; not an IDE attached to).
 * @returns The action, with the reason when it is a restart, and with a swap whether the host then applies files too.
 */
export function planReload({
  before,
  after,
  descriptors,
  isNonDynamic = () => false,
  canApply = false,
  liveResources = new Set()
}: {
  before: HostSnapshot;
  after: HostSnapshot;
  descriptors: {
    before: string;
    after: string;
  };
  isNonDynamic?: (extensionPoint: string) => boolean;
  canApply?: boolean;
  /** The resource files a contribution reads, before or after the change (`readLiveResources`). */
  liveResources?: ReadonlySet<string>;
}) {
  const paths = new Set([...before.keys(), ...after.keys()]);
  const changed = [...paths].filter(file => before.get(file) !== after.get(file));
  if (changed.length === 0) {
    return { action: ReloadAction.NONE } as const;
  }

  // The host applies theme files by itself, so they never stand in the way of a swap
  const rest = changed.filter(file => !isLiveFile(file));
  if (rest.length === 0) {
    return {
      action: ReloadAction.LIVE,
      changed
    } as const;
  }

  // A descriptor whose own extension points changed is not applied, which makes it a restart (`ROOT_FACTS`)
  const isDescriptorApplied = !isPointsEdit(descriptors);
  const applied = canApply
    ? rest.filter(
        file =>
          (isDescriptorApplied || file !== DESCRIPTOR_FILE) &&
          isAppliedFile({
            file,
            liveResources
          })
      )
    : [];
  const unapplied = rest.filter(file => !applied.includes(file));
  if (unapplied.length === 0) {
    return {
      action: ReloadAction.APPLY,
      changed
    } as const;
  }

  if (unapplied.every(isCodeFile)) {
    return {
      action: ReloadAction.SWAP,
      changed,
      isApplied: applied.length > 0
    } as const;
  }

  // What neither applies live nor swaps: the host reads it only as the plugin loads
  const forcedBy = unapplied.filter(file => !isCodeFile(file));
  const descriptorReason = changed.includes(DESCRIPTOR_FILE)
    ? descriptorRestartReason({
        ...descriptors,
        isNonDynamic,
        // A sandbox's jar depends optionally on every plugin with points, so a new dependency is linked already
        isDependencyLinked: canApply
      })
    : undefined;
  // The IDE reloads a plugin from the descriptors it read at start (`DynamicPluginVfsListener`), so one that changed
  // and that no running host applies takes a restart
  // A sandbox's host would apply its descriptor, but a reload keeps what the jar's said at start; a dependency is
  // linked already, so only another change counts
  const isJarDescriptorStale =
    canApply && withoutDependencies(descriptors.before) !== withoutDependencies(descriptors.after);
  const staleDescriptors = [
    ...forcedBy.filter(file => APPLIED_DESCRIPTOR.test(file)),
    ...(isJarDescriptorStale ? [DESCRIPTOR_FILE] : [])
  ];
  const reason =
    descriptorReason ??
    (staleDescriptors.length === 0
      ? undefined
      : `${staleDescriptors.join(", ")} changed, and the IDE reloads a plugin only from the descriptor it read at start`);
  return reason === undefined
    ? ({
        action: ReloadAction.RELOAD,
        changed,
        forcedBy
      } as const)
    : ({
        action: ReloadAction.RESTART,
        reason,
        forcedBy
      } as const);
}

/**
 * Gathers triggers into runs: a run starts once the triggers stopped for
 * `delayMs`, and triggers that arrive while it runs make exactly one more run
 * after it.
 *
 * @param options - The quiet time to wait for and the work to run.
 * @returns `trigger` to call on every change and `dispose` to stop waiting.
 */
export function createCoalescer({ delayMs, run }: { delayMs: number; run: () => Promise<void> }) {
  let timer: NodeJS.Timeout | undefined;
  let isRunning = false;
  let isPending = false;

  async function start() {
    timer = undefined;
    isRunning = true;
    try {
      await run();
    } finally {
      isRunning = false;
    }

    if (isPending) {
      isPending = false;
      trigger();
    }
  }

  function trigger() {
    if (isRunning) {
      isPending = true;
      return;
    }

    clearTimeout(timer);
    timer = setTimeout(start, delayMs);
  }

  return {
    trigger,
    dispose() {
      clearTimeout(timer);
      isPending = false;
    }
  };
}

/**
 * The earliest load stamp that can be of the rebuilt plugin: the moment its jar was written. A stamp from before it,
 * such as the one an IDE still starting up writes while Gradle builds, is of the old plugin.
 *
 * @param options - When the rebuild began, and the modification times of the plugin's jars in the sandbox after it.
 * @returns The newest of those times; the start of the rebuild when no jar is newer.
 */
export function rebuiltSinceMs({ startedAtMs, jarTimesMs }: { startedAtMs: number; jarTimesMs: readonly number[] }) {
  return Math.max(startedAtMs, ...jarTimesMs);
}

/**
 * Waits until the IDE has loaded a rebuilt plugin: the host stamps a file each
 * time it loads, so an edit made while the IDE unloads the old version is
 * built after the new one is in, never dropped.
 *
 * The IDE only notices a plugin jar whose content changed in place, so a jar
 * that was replaced (a new file, or a change the IDE's refresh missed) gets
 * `nudge` every `nudgeEveryMs` until the stamp shows up.
 *
 * @param options - Reads the stamp's time, the time the build finished, how long to wait at most, the pause between looks, and the nudge with its period.
 * @returns Whether the stamp showed up in time; a timeout only stops the wait, the next reload goes on.
 */
export async function waitUntilLoaded({
  readStampMs,
  sinceMs,
  timeoutMs,
  intervalMs,
  wait,
  nudge = () => {},
  nudgeEveryMs = Number.POSITIVE_INFINITY,
  now = Date.now
}: {
  readStampMs: () => number | undefined;
  sinceMs: number;
  timeoutMs: number;
  intervalMs: number;
  wait: (milliseconds: number) => Promise<unknown>;
  nudge?: () => void;
  nudgeEveryMs?: number;
  now?: () => number;
}) {
  const deadline = now() + timeoutMs;
  let nextNudge = now() + nudgeEveryMs;
  while (now() < deadline) {
    if ((readStampMs() ?? 0) >= sinceMs) {
      return true;
    }

    if (now() >= nextNudge) {
      nudge();
      nextNudge = now() + nudgeEveryMs;
    }

    await wait(intervalMs);
  }

  return false;
}

const KOTLIN_ERROR = /^e: (?:file:\/\/\/)?(.+?\.kt):(\d+)(?::\d+)?:? (.*)$/gmu;

/**
 * The Kotlin compile errors in Gradle's output, as `File.kt:line message`.
 *
 * @param output - What Gradle printed.
 * @returns One line per error, the folders of the path dropped.
 */
export function compileErrors(output: string) {
  return [...output.matchAll(KOTLIN_ERROR)].map(
    ([, file = "", line, message]) => `${file.split(/[\\/]/u).at(-1)}:${line} ${message}`
  );
}

const STACK_FRAME = /^\s+at /u;
const NODE_VERSION_TRAILER = /^Node\.js v\d/u;

/**
 * Why a `prepare` child failed: its error message and the frame that raised it, without the rest of the stack, which
 * would push the message out of a short report.
 *
 * @param output - What the child printed.
 * @returns The output with every stack frame after the first, and Node's version line, removed.
 */
export function prepareFailure(output: string) {
  const lines = output.trim().split(/\r?\n/u);
  const firstFrame = lines.findIndex(line => STACK_FRAME.test(line));
  return lines
    .filter((line, index) => index <= firstFrame || !STACK_FRAME.test(line))
    .filter(line => !NODE_VERSION_TRAILER.test(line))
    .join("\n")
    .trim();
}
