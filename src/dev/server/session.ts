import { runPlugin } from "#src/app/run-plugin.js";
import type { PluginDefinition, RunOptions } from "#src/app/run-plugin.js";
import type { Frame } from "#src/messaging/frame.js";
import type { ActionHandler } from "#src/pipeline/kinds/actions/action.js";
import type { Transport } from "#src/transport/transport.js";

// The development server and the plugin it runs are loaded by different
// module systems (Node's and Vite's), so they cannot share a module: what
// they share sits on the global scope under one name.

/** What outlives a re-run of the plugin: the link to the IDE, and how to stop the run before it. */
export interface DevelopmentSession {
  readonly transport: Transport<Frame>;
  stop: (() => void) | null;

  /** The run under way or last made: the next one starts when it has ended. */
  running: Promise<void>;

  /** The action handlers of the run, by id: the running plugin reads each one from here as it is invoked. */
  actions: Record<string, ActionHandler>;

  /** Runs the entry again; the server sets it, and the entry calls it when Vite reloads the whole program. */
  reload(): void;
}

declare global {
  var intellijSvelteDevelopmentSession: DevelopmentSession | undefined;
}

/** Opens the session the plugin will find; the development server calls it once, before the first run. */
export function openDevelopmentSession({ transport, reload }: { transport: Transport<Frame>; reload(): void }) {
  const session: DevelopmentSession = {
    transport,
    stop: null,
    running: Promise.resolve(),
    actions: {},
    reload
  };
  globalThis.intellijSvelteDevelopmentSession = session;
  return session;
}

/**
 * `runPlugin` for the development server: the plugin talks over the link the
 * server keeps, and a run that follows an edit first unmounts the run before
 * it, so the IDE sees one plugin whose interface changed.
 *
 * @param definition - The components, action handlers and options `runPlugin` takes.
 */
export async function runPluginInDevelopment(definition: PluginDefinition & RunOptions) {
  const session = globalThis.intellijSvelteDevelopmentSession;
  if (!session) {
    throw new Error("no development session is open: start the plugin with `intellij-svelte dev`");
  }

  // One at a time: stopping a run disconnects the IDE, which a run still starting would then find gone.
  const run = session.running.then(async () => {
    session.stop?.();
    session.stop = null;
    session.actions = { ...definition.actions };
    session.stop = await runPlugin({
      ...definition,
      actions: session.actions,
      transport: session.transport,
      // The server owns the link and the process; a re-run must not end either.
      onClosed() {}
    });
  });
  // A run that failed must not keep the next one from starting.
  session.running = run.catch(() => {});
  await run;
}

/**
 * Swaps the handler of one edited action into the running plugin; the other entrypoints and their state stay.
 *
 * @param options - The action's id in plugin.xml, and the new handler, or nothing when the edited module did not
 *   load, which keeps the one before it.
 */
export function replaceActionInDevelopment({ id, run }: { id: string; run: ActionHandler | undefined }) {
  const actions = globalThis.intellijSvelteDevelopmentSession?.actions;
  if (actions && run) {
    actions[id] = run;
    console.error(`[hot] action ${id} replaced`);
  }
}
