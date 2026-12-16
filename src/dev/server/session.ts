import { writeFileSync } from "node:fs";
import path from "node:path";

import { setActionUpdater } from "#src/app/features/actions.js";
import { ProtocolVersionError, runPlugin } from "#src/app/run-plugin.js";
import type { RunOptions } from "#src/app/run-plugin.js";
import { RELEASE_SCOPE_KEY } from "#src/dev/native/classes/contract.js";
import { installStateKeeping } from "#src/dev/state/instances.js";
import { createAdoptingTransport } from "#src/dev/state/wire-ids.js";
import type { HostMirror } from "#src/dev/state/wire/mirror.js";
import { DEV_STATUS_ENV } from "#src/dev/status.js";
import { createReleaseScope, handOverRun, holdUntilStop, releaseSafely } from "#src/ide/session.js";
import type { Frame } from "#src/messaging/frame.js";
import { DEV_HOST_SEEN_FILE } from "#src/pipeline/host/host-contract.js";
import type { ActionHandler, ActionUpdater } from "#src/pipeline/kinds/actions/action.js";
import { PROTOCOL_VERSION } from "#src/protocol/names/message-type.js";
import type { Transport } from "#src/transport/transport.js";
import { suspend } from "#src/web-apis/runtime/lifecycle.js";

import { hostProtocolNow, HostProtocolStep, statusTimeNow, waitForHostProtocol } from "./host-protocol.ts";
import { createLivePlugin, type LiveDefinition } from "./live/live-plugin.ts";

// The development server and the plugin it runs are loaded by different
// module systems (Node's and Vite's), so they cannot share a module: what
// they share sits on the global scope under one name.

/** The plugin that runs, which an edit updates in place. */
interface Running {
  /** The `runPlugin` that started it: another one means the framework itself changed. */
  readonly run: typeof runPlugin;
  readonly live: ReturnType<typeof createLivePlugin>;
  setup: RunOptions["setup"];
  /** Tells `runtime.onSuspend` the plugin stops for good (the IDE closed it), not for an edit; a run an older framework started has none. */
  suspend?(): Promise<void>;
  stop(): void;
}

/** What outlives a re-run of the entry: the link to the IDE and the running plugin. */
interface DevelopmentSession {
  readonly transport: Transport<Frame>;
  running: Running | null;

  /** The run under way or last made: the next one starts when it has ended. */
  queue: Promise<void>;

  /** The action handlers of the run, by id: the running plugin reads each one from here as it is invoked. */
  actions: Record<string, ActionHandler>;

  /** Keeps what the user changed in the open surfaces, and what they show on screen, for the run that comes next. */
  keepState(): void;

  /** Called once a run has started: what it did not take over from the one before is removed after a while. */
  settle?(): void;

  /** Runs the entry again; the server sets it, and the entry calls it when Vite reloads the whole program. */
  reload(): void;

  /**
   * Ends the wait of a run whose framework speaks another protocol version than the IDE's host: the run that comes
   * next decides again. Set by a framework that has it; an older one leaves it unset.
   */
  stopWaiting?: (() => void) | undefined;
}

declare global {
  var intellijSvelteDevelopmentSession: DevelopmentSession | undefined;
}

/** Opens the session the plugin will find; the development server calls it once, before the first run. */
export function openDevelopmentSession({
  transport,
  reload,
  mirror
}: {
  transport: Transport<Frame>;
  reload(): void;
  /** What the IDE shows already, when an earlier process drew it. */
  mirror?: HostMirror;
}) {
  const adopting = createAdoptingTransport({
    link: transport,
    mirror
  });
  const { keepSurfaces } = installStateKeeping(adopting.adopt);
  const session: DevelopmentSession = {
    keepState() {
      releaseSafely(keepSurfaces);
      adopting.handOver();
    },
    settle: adopting.settle,
    transport: adopting.transport,
    running: null,
    queue: Promise.resolve(),
    actions: {},
    reload
  };
  globalThis.intellijSvelteDevelopmentSession = session;
  return session;
}

/** Tells `dev` which version the IDE's host answered with, which its status then says the host runs. */
function noteHostVersion(version: number | undefined) {
  const statusFile = process.env[DEV_STATUS_ENV];
  if (statusFile === undefined || version === undefined) {
    return;
  }

  writeFileSync(path.join(path.dirname(statusFile), DEV_HOST_SEEN_FILE), String(version));
}

async function startPlugin({
  session,
  definition
}: {
  session: DevelopmentSession;
  definition: LiveDefinition & RunOptions;
}) {
  const live = createLivePlugin(session.actions);
  live.update(definition);
  const stop = await runPlugin({
    actions: session.actions,
    features: [live.feature],
    background: live.background,
    transport: session.transport,
    ...(definition.setup && {
      setup: definition.setup
    }),
    // The server owns the link and the process; a re-run must not end either.
    onClosed() {}
  });
  session.running = {
    run: runPlugin,
    live,
    setup: definition.setup,
    suspend,
    stop
  };
}

/** Runs `task` in a part of the plugin of its own, and returns what undoes what it held. */
function runInOwnScope(task: () => void) {
  const scope = createReleaseScope();
  const letGo = holdUntilStop(() => scope.release());
  scope.run(task);
  return () => {
    letGo();
    scope.release();
  };
}

/**
 * Holds back a run whose framework speaks another protocol version than the host the IDE runs, which `dev` is building
 * or swapping in: the running app and host keep talking as a pair, and the run starts once the host speaks its version.
 * A run that comes before then replaces the waiting one.
 */
function startOnceHostSpeaks({
  session,
  definition,
  after
}: {
  session: DevelopmentSession;
  definition: LiveDefinition & RunOptions;
  /** A host that just refused the app: the run waits for a status newer than this one. */
  after?: string | undefined;
}) {
  const controller = new AbortController();
  session.stopWaiting = () => controller.abort();
  waitForHostProtocol({
    protocol: PROTOCOL_VERSION,
    ...(after !== undefined && {
      after
    }),
    signal: controller.signal,
    onWaiting: reason => console.error(`[hot] ${reason}`)
  })
    .then(isReady => {
      if (!isReady) {
        return undefined;
      }

      console.error("[hot] the IDE's host speaks this app's protocol version: starting the app");
      return runPluginInDevelopment(definition);
    })
    .catch((error: unknown) => console.error(error));
}

/**
 * `runPlugin` for the development server: the plugin talks over the link the server keeps, and a run of the entry that
 * follows an edit updates the plugin that runs, replacing only what changed. What is open stays open. Only a change of
 * the framework's own modules unmounts the plugin and starts it again, over the same link. The IDE keeps showing what
 * it showed, embeds included, until the new run has drawn it, and then gets only the difference; what the user changed
 * in an open surface is there again.
 *
 * @param definition - The components, action handlers, features and options of the entry.
 * @example
 *   await runPluginInDevelopment({ toolWindows: { Todo }, liveFeatures: [] });
 */
export async function runPluginInDevelopment(definition: LiveDefinition & RunOptions) {
  // A part of a class's setup holds what it makes in the IDE on its own, so a newer one replaces it
  Object.assign(globalThis, { [Symbol.for(RELEASE_SCOPE_KEY)]: runInOwnScope });
  const session = globalThis.intellijSvelteDevelopmentSession;
  if (!session) {
    throw new Error("no development session is open: start the plugin with `intellij-svelte dev`");
  }

  // One at a time: stopping a run disconnects the IDE, which a run still starting would then find gone.
  const run = session.queue.then(async () => {
    session.stopWaiting?.();
    session.stopWaiting = undefined;
    const { running } = session;
    if (running?.run === runPlugin) {
      if (running.setup !== definition.setup) {
        running.setup = definition.setup;
        await definition.setup?.();
      }

      running.live.update(definition);
      return;
    }

    // A new framework that speaks another version than the IDE's host: the old pair keeps running until `dev` swaps in
    // the host that speaks it, instead of an app the host would refuse
    const isHostBehind = hostProtocolNow(PROTOCOL_VERSION).step !== HostProtocolStep.START;
    if (isHostBehind) {
      startOnceHostSpeaks({
        session,
        definition
      });
      return;
    }

    session.running = null;

    if (running) {
      // The old code's stop, which may be the very thing the edit fixes: it must not keep the new one from starting
      releaseSafely(() => session.keepState());
      // Handed over, not cut off: what is in flight as it stops (a clip that plays) finishes
      releaseSafely(() => handOverRun(() => running.stop()));
    }

    try {
      await startPlugin({
        session,
        definition
      });
    } catch (error) {
      // The host answered with another version than `dev` said: the app starts again once `dev` says the host moved
      if (!(error instanceof ProtocolVersionError)) {
        throw error;
      }

      console.error(`[hot] ${error.message}`);
      noteHostVersion(error.hostVersion);
      startOnceHostSpeaks({
        session,
        definition,
        after: statusTimeNow()
      });
      return;
    }

    session.settle?.();
  });
  // A run that failed must not keep the next one from starting.
  session.queue = run.catch(() => {});
  await run;
}

/**
 * Swaps the handler of one edited action into the running plugin; the other entrypoints and their state stay.
 *
 * @param options - The action's id in plugin.xml, and the new handler, or nothing when the edited module did not
 *   load, which keeps the one before it.
 */
export function replaceActionInDevelopment({
  id,
  run,
  update
}: {
  id: string;
  run: ActionHandler | undefined;
  update?: ActionUpdater | undefined;
}) {
  const actions = globalThis.intellijSvelteDevelopmentSession?.actions;
  if (actions && run) {
    actions[id] = run;
    setActionUpdater({
      id,
      update
    });
    console.error(`[hot] action ${id} replaced`);
  }
}
