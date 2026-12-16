import { ideLink } from "#src/ide/connection.js";
import { RuntimeMessageType } from "#src/protocol/areas/web/runtime/runtime.js";
import type { HostPluginChange } from "#src/protocol/areas/web/runtime/runtime.js";
import { createChromeEvent } from "#src/web-apis/events.js";

import { ExtensionInstallType, PluginChange } from "./enums.ts";
import { pluginInfo } from "./environment/plugin-info.ts";

/** One plugin in `chrome.management`'s shape. */
export interface ExtensionInfo {
  id: string;
  name: string;
  version: string;
  description: string;
  enabled: boolean;
  installType: ExtensionInstallType;
  /** Who made it; the IDE has this, Chrome's `ExtensionInfo` does not. */
  vendor: string;
}

const UNLISTED =
  "management.get and getAll are not available: the IDE keeps its plugin list internal; listen to onInstalled, onUninstalled, onEnabled and onDisabled";

// The host watches the IDE's plugins only while one of the four events has a listener
let watchers = 0;
function watchPlugins() {
  watchers += 1;

  if (watchers === 1) {
    ideLink().notify(RuntimeMessageType.WATCH_PLUGINS, true);
  }

  return () => {
    watchers -= 1;

    if (watchers === 0) {
      ideLink().notify(RuntimeMessageType.WATCH_PLUGINS, false);
    }
  };
}

const changeEvents = {
  [PluginChange.INSTALLED]: createChromeEvent<[info: ExtensionInfo]>({ start: watchPlugins }),
  [PluginChange.UNINSTALLED]: createChromeEvent<[id: string]>({ start: watchPlugins }),
  [PluginChange.ENABLED]: createChromeEvent<[info: ExtensionInfo]>({ start: watchPlugins }),
  [PluginChange.DISABLED]: createChromeEvent<[info: ExtensionInfo]>({ start: watchPlugins })
};

/** Tells `management`'s events what the host saw happen to a plugin. */
export function reportPluginChange({ change, plugin }: HostPluginChange) {
  if (change === PluginChange.UNINSTALLED) {
    changeEvents[change].dispatch(plugin.id);
    return;
  }

  changeEvents[change].dispatch(plugin);
}

/**
 * `chrome.management`: the plugins the IDE has, and what happens to them.
 *
 * @example
 *   const plugins = await management.getAll();
 *   management.onInstalled.addListener(({ name }) => console.info(`${name} was installed`));
 */
export const management = {
  /**
   * This plugin, as the IDE loaded it.
   *
   * @example
   *   const { installType } = await management.getSelf();
   */
  async getSelf() {
    const { id, name, version, description, vendor, isDevelopment } = pluginInfo();
    const installType: ExtensionInstallType = isDevelopment
      ? ExtensionInstallType.DEVELOPMENT
      : ExtensionInstallType.NORMAL;
    const self: ExtensionInfo = {
      id,
      name,
      version,
      description,
      enabled: true,
      installType,
      vendor
    };
    return self;
  },
  /**
   * Rejects: the IDE keeps its list of plugins to itself (the platform marks every way to read it internal).
   *
   * @example
   *   await management.getAll().catch(() => []);
   */
  getAll() {
    return Promise.reject<ExtensionInfo[]>(new Error(UNLISTED));
  },
  /**
   * Rejects, as `getAll` does: the IDE answers no lookup of another plugin. The four events do carry the plugin.
   *
   * @example
   *   await management.get("org.jetbrains.plugins.github").catch(() => undefined);
   */
  get(id: string) {
    return Promise.reject<ExtensionInfo>(new Error(`${UNLISTED} (asked for "${id}")`));
  },
  /** A plugin was installed. */
  onInstalled: changeEvents[PluginChange.INSTALLED].event,
  /** A plugin was uninstalled: the listener gets its id. */
  onUninstalled: changeEvents[PluginChange.UNINSTALLED].event,
  /** A plugin was enabled, which loads it unless it needs a restart. */
  onEnabled: changeEvents[PluginChange.ENABLED].event,
  /** A plugin was disabled. */
  onDisabled: changeEvents[PluginChange.DISABLED].event
};
