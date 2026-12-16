import { pathToFileURL } from "node:url";

import { ideLink } from "#src/ide/connection.js";
import { publicPath } from "#src/ide/public-files.js";
import { RuntimeMessageType } from "#src/protocol/areas/web/runtime/runtime.js";
import { onMessage, sendMessage } from "#src/web-apis/offscreen/messaging.js";

import { pluginInfo } from "./environment/plugin-info.ts";
import { onInstalled, onStartup, onSuspend } from "./lifecycle.ts";

/**
 * `chrome.runtime`: the plugin itself. `getURL` answers a `file:` URL, which `<WebView src>`, `<Icon src>` and
 * `action.setIcon` take; `node:url`'s `fileURLToPath` gives the path a process takes.
 *
 * @example
 *   const page = runtime.getURL("page/index.html");
 *   const { version } = runtime.getManifest();
 */
export const runtime = {
  /** The plugin's id, as `manifest.id` of the config. */
  get id() {
    return pluginInfo().id;
  },
  /**
   * The plugin as the IDE loaded it.
   *
   * @example
   *   const { name, version } = runtime.getManifest();
   */
  getManifest() {
    const { name, version, description } = pluginInfo();
    return {
      name,
      version,
      description
    };
  },
  /**
   * The `file:` URL of a file of the project's `public/` folder, where the plugin runs.
   *
   * @example
   *   <WebView src={runtime.getURL("page/index.html")} />
   */
  getURL(path: string) {
    return pathToFileURL(publicPath(path.replace(/^\/+/u, ""))).href;
  },
  /**
   * Opens the Settings dialog on the plugin's page; rejects when the plugin has none.
   *
   * @example
   *   await runtime.openOptionsPage();
   */
  async openOptionsPage() {
    const isOpened = await ideLink().sendMessage(RuntimeMessageType.OPEN_OPTIONS_PAGE);
    if (!isOpened) {
      throw new Error("Could not open an options page: add entrypoints/<name>.settings.svelte");
    }
  },
  /**
   * Opens `url` in the browser when the user uninstalls the plugin; an empty string forgets it. Only http and https,
   * as in Chrome. Set it each run: the IDE keeps it while the plugin runs.
   *
   * @example
   *   await runtime.setUninstallURL("https://example.com/feedback");
   */
  async setUninstallURL(url: string) {
    const isWeb = url === "" || /^https?:\/\//iu.test(url);
    if (!isWeb) {
      throw new Error(`setUninstallURL takes an http or https URL, not "${url}"`);
    }

    await ideLink().sendMessage(RuntimeMessageType.SET_UNINSTALL_URL, url === "" ? null : url);
  },
  /** Asks the offscreen document of `chrome.offscreen`. */
  sendMessage,
  /** What the offscreen document sends. */
  onMessage,
  /** The plugin was installed, or runs in a new version. */
  onInstalled,
  /** The first run since the IDE started. */
  onStartup,
  /**
   * The plugin is about to stop: its project closed, the IDE quits, or the plugin is unloaded. A listener that returns
   * a promise is waited for, up to 1.5 s; `pagehide` runs after it.
   *
   * @example
   *   runtime.onSuspend.addListener(() => saveDraft());
   */
  onSuspend
};
