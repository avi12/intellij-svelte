import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { HostProxy, WatchIdle } from "#src/protocol/areas/web/runtime/runtime.js";
import { RuntimeMessageType } from "#src/protocol/areas/web/runtime/runtime.js";
import { ProxyMode } from "#src/web-apis/runtime/enums.js";
import type { UserIdleState } from "#src/web-apis/runtime/enums.js";
import { PLUGIN_ENV } from "#src/web-apis/runtime/environment/plugin-info.js";
import type { PluginInfo } from "#src/web-apis/runtime/environment/plugin-info.js";

import type { FakeAreaContext } from "./context.ts";

const PLUGIN: Omit<PluginInfo, "dataPath"> = {
  id: "com.example.plugin",
  name: "Example",
  version: "1.0.0",
  description: "",
  vendor: "",
  isDevelopment: false,
  ideSession: "1"
};

/** What the fake IDE answers, and the moves a test can make, for chrome.runtime, chrome.management, IdleDetector and chrome.proxy. */
export function runtimeFake({ host, settle }: FakeAreaContext) {
  const idleWatches: WatchIdle[] = [];
  const pluginWatches: boolean[] = [];
  const uninstallUrls: (string | null)[] = [];
  let hasOptionsPage = true;
  let proxy: HostProxy = {
    mode: ProxyMode.DIRECT,
    pacUrl: null,
    server: null
  };
  host.onMessage(RuntimeMessageType.OPEN_OPTIONS_PAGE, () => hasOptionsPage);
  host.onMessage(RuntimeMessageType.WATCH_IDLE, ({ data }) => {
    idleWatches.push(data);
  });
  host.onMessage(RuntimeMessageType.READ_PROXY, () => proxy);
  host.onMessage(RuntimeMessageType.WATCH_PLUGINS, ({ data }) => {
    pluginWatches.push(data);
  });
  host.onMessage(RuntimeMessageType.SET_UNINSTALL_URL, ({ data }) => {
    uninstallUrls.push(data);
  });
  return {
    /** Has `runtime` and `management` see this plugin, as the host would have said at the app's start. */
    setPlugin(changes: Partial<PluginInfo> = {}) {
      process.env[PLUGIN_ENV] = JSON.stringify({
        ...PLUGIN,
        dataPath: changes.dataPath ?? mkdtempSync(join(tmpdir(), "intellij-svelte-data-")),
        ...changes
      });
    },
    setOptionsPage(isThere: boolean) {
      hasOptionsPage = isThere;
    },
    setProxy(next: HostProxy) {
      proxy = next;
    },
    /** Each start (`true`) and stop (`false`) of the host's watch of the IDE's plugins, in order. */
    pluginWatches,
    /** Each page `runtime.setUninstallURL` set, in order; `null` forgot it. */
    uninstallUrls,
    /** What each detector asked for, in order; a `null` threshold stopped its reports. */
    idleWatches,
    async changeIdleState(state: UserIdleState, watchId = idleWatches.at(-1)?.watchId ?? 0) {
      await host.sendMessage(RuntimeMessageType.IDLE_STATE_CHANGED, {
        watchId,
        state
      });
      await settle();
    }
  };
}
