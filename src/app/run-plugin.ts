import type { Component } from "svelte";

import { i18n } from "#src/i18n/global.js";
import { connectIde } from "#src/ide/connection.js";
import { holdUntilStop, releaseSafely, startSession } from "#src/ide/session.js";
import type { Frame } from "#src/messaging/frame.js";
import { DEV_MANIFEST_ENV } from "#src/pipeline/host/host-contract.js";
import type { ActionHandler } from "#src/pipeline/kinds/actions/action.js";
import { SessionMessageType } from "#src/protocol/areas/platform/session.js";
import { RenderingMessageType } from "#src/protocol/areas/ui/rendering.js";
import { createIdeLink } from "#src/protocol/link.js";
import { PROTOCOL_VERSION } from "#src/protocol/names/message-type.js";
import { createOpsHost } from "#src/renderer/ops-host.js";
import { createStdioTransport, reserveStdout } from "#src/transport/stdio.js";
import type { Transport } from "#src/transport/transport.js";
import { suspend } from "#src/web-apis/runtime/lifecycle.js";

import type { PluginFeature, PluginFeatureContext } from "./feature.ts";
import { actionsFeature } from "./features/actions.ts";
import { gutterClicksFeature } from "./features/gutter-clicks.ts";
import { fixCommandsFeature } from "./features/language/fixes.ts";
import { capabilitiesFeature } from "./features/project/capabilities.ts";
import { surfacesFeature } from "./features/surfaces.ts";
import { notificationEventsFeature, themeFeature } from "./features/web-apis.ts";
import { bookmarksFeature } from "./features/web/data/bookmarks.ts";
import { downloadsFeature } from "./features/web/data/downloads.ts";
import { filesFeature } from "./features/web/data/files.ts";
import { storageFeature } from "./features/web/data/storage.ts";
import { mediaFeature } from "./features/web/runtime/media.ts";
import { runtimeFeature } from "./features/web/runtime/runtime.ts";
import { commandsFeature } from "./features/web/windows/commands.ts";
import { offscreenFeature } from "./features/web/windows/offscreen.ts";
import { panelsFeature } from "./features/web/windows/panels.ts";
import { pictureInPictureFeature } from "./features/web/windows/picture-in-picture.ts";
import { tabsFeature } from "./features/web/windows/tabs.ts";

/** Set by the host on the app it starts for the New Project wizard. */
const WIZARD_ENV = "INTELLIJ_SVELTE_WIZARD";

type Task = () => void | Promise<void>;

/**
 * What a plugin is made of, every part optional: a component per tool window
 * and a handler per action, keyed by the ids in plugin.xml, and what runs
 * once when the project opens.
 */
export interface PluginDefinition {
  readonly toolWindows?: Readonly<Record<string, Component>>;
  readonly actions?: Readonly<Record<string, ActionHandler>>;
  readonly background?: Task;

  /** What else listens to the host: one per area the plugin uses, attached before the handshake. */
  readonly features?: readonly PluginFeature[];
}

/** How the plugin reaches the host: stdin and stdout of the process, unless a test passes a link of its own. */
export interface RunOptions {
  readonly transport?: Transport<Frame>;

  /** Runs once the host has answered, before any component mounts or action runs (loading storage, say). */
  setup?(): Promise<void>;
  onError?(error: Error): void;
  onClosed?(): void;

  /** The app serves the New Project wizard, with no project: `background` does not run. The host says so. */
  readonly isWizardRun?: boolean;
}

/** What to do about a host that speaks another protocol version: in `dev` the IDE holds an older host, otherwise the build is off. */
function versionFix() {
  const isDevelopment = process.env[DEV_MANIFEST_ENV] !== undefined;
  if (isDevelopment) {
    return "`dev` held the new app back for the host of its version, which the IDE does not run yet: `intellij-svelte problems` names what keeps it out";
  }

  return "rebuild the plugin with `intellij-svelte build` so the host and the package come from the same release";
}

/** The error for a host that speaks another version of the protocol. */
export class ProtocolVersionError extends Error {
  override readonly name: string = "ProtocolVersionError";

  /** The version the host answered with. */
  readonly hostVersion: number | undefined;

  constructor(message: string, hostVersion?: number) {
    super(message);
    this.hostVersion = hostVersion;
  }
}

function stdioTransport() {
  reserveStdout();
  return createStdioTransport<Frame>();
}

/** A tool window's key as the descriptor spells it: a `__MSG_name__` reference is its default-locale text. */
export function descriptorText(key: string) {
  const name = /^__MSG_([\w@]+)__$/u.exec(key)?.[1];
  return name === undefined ? key : i18n.getDefaultMessage(name);
}

/**
 * Starts the plugin: connects to the host, then mounts the component of each
 * tool window when the IDE opens it and runs each action when the user
 * invokes it. Call it once, from the entry of the bundle.
 *
 * @param plugin - The components and action handlers, by manifest id, with a transport other than stdio and what to do with errors.
 * @returns A function that unmounts everything and closes the link.
 */
export async function runPlugin({
  toolWindows = {},
  actions = {},
  background,
  features = [],
  transport = stdioTransport(),
  setup = async () => {},
  onError = error => console.error(error),
  onClosed = () => process.exit(0),
  isWizardRun = process.env[WIZARD_ENV] === "true"
}: PluginDefinition & RunOptions) {
  // The IDE closed the app's input: the plugin is told it stops, what it holds is undone (`pagehide` included), and
  // only then does the process leave
  async function closeAfterSuspend() {
    await suspend();
    stop();
    onClosed();
  }

  const link = createIdeLink({
    transport,
    onError,
    onClosed() {
      closeAfterSuspend().catch((error: unknown) => console.error(error));
    }
  });
  const host = createOpsHost({ send: commit => link.notify(RenderingMessageType.COMMIT, commit) });
  const connected = Promise.withResolvers<undefined>();
  const context: PluginFeatureContext = {
    link,
    host,
    connected: connected.promise,
    surfaces: new Map(Object.entries(toolWindows).map(([key, component]) => [descriptorText(key), component])),
    actions: new Map(),
    surfaceResolvers: new Set()
  };
  link.onMessage(RenderingMessageType.EVENT, ({ data }) => {
    host.dispatch(data);
  });
  const attached: readonly PluginFeature[] = [
    surfacesFeature,
    actionsFeature(actions),
    themeFeature,
    capabilitiesFeature,
    notificationEventsFeature,
    gutterClicksFeature,
    fixCommandsFeature,
    downloadsFeature,
    tabsFeature,
    commandsFeature,
    storageFeature,
    filesFeature,
    bookmarksFeature,
    offscreenFeature,
    pictureInPictureFeature,
    runtimeFeature,
    mediaFeature,
    panelsFeature,
    ...features
  ];
  const endSession = startSession(context);
  function stop() {
    // Each on its own: whatever fails, the link is closed and a next run can start
    for (const step of [endSession, () => host.flush(), () => connectIde(null), () => link.close()]) {
      releaseSafely(step);
    }
  }

  try {
    for (const feature of attached) {
      const detach = feature(context);
      if (detach) {
        holdUntilStop(detach);
      }
    }

    connectIde(link);
    const { version } = await link.sendMessage(SessionMessageType.HELLO, { version: PROTOCOL_VERSION });
    const isSameVersion = version === PROTOCOL_VERSION;
    if (!isSameVersion) {
      throw new ProtocolVersionError(
        `the host speaks protocol version ${version}, this package speaks version ${PROTOCOL_VERSION}; ${versionFix()}`,
        version
      );
    }

    await setup();
    connected.resolve(undefined);

    // The app of the New Project wizard has no project of its own, so what runs when one opens does not
    if (!isWizardRun) {
      await background?.();
    }
  } catch (error) {
    // Nobody gets the stop of a run that failed: what its features attached would stay held by the session, listening
    // on the link, and under `dev` every module those hold would outlive each later edit
    stop();
    throw error;
  }

  return stop;
}
