import { BADGE_GLOBALS } from "./badge/globals.ts";
import { DEVICE_GLOBALS } from "./device/globals.ts";
import { FILES_GLOBALS } from "./files/globals.ts";
import { INDEXED_DB_GLOBALS } from "./indexeddb/globals.ts";
import { MEDIA_GLOBALS } from "./media/globals.ts";
import { NETWORK_GLOBALS } from "./network/globals.ts";
import { Notification } from "./notifications/notification.ts";
import { ORIGIN_GLOBALS } from "./origin/globals.ts";
import { ClipboardItem } from "./page/clipboard-item.ts";
import { clipboard } from "./page/clipboard.ts";
import { alert, confirm, prompt } from "./page/dialogs.ts";
import { queryLocalFonts } from "./page/fonts.ts";
import { matchMedia } from "./page/match-media.ts";
import { open } from "./page/window.ts";
import { RUNTIME_GLOBALS } from "./runtime/globals.ts";
import { SCREEN_GLOBALS } from "./screens/globals.ts";
import { STORAGE_GLOBALS } from "./storage/globals.ts";
import { localStorage, sessionStorage } from "./storage/storage.ts";
import type { WebGlobals } from "./web-globals.ts";
import { WORKER_GLOBALS } from "./workers/globals.ts";

function defineGlobal({ target, name, value }: { target: object; name: string; value: unknown }) {
  Object.defineProperty(target, name, {
    value,
    configurable: true,
    writable: true
  });
}

/**
 * Puts the web APIs where a browser has them: `Notification`, `localStorage`,
 * `sessionStorage`, `matchMedia`, `alert`, `confirm`, `prompt`, `open`, the file
 * pickers and their handles on the global scope and `navigator.clipboard`. The entry the build generates calls this
 * once; a plugin that prefers explicit imports takes the same objects from
 * `intellij-svelte/web-apis` and bundles only those.
 */
export function installWebApis() {
  const groups: readonly WebGlobals[] = [
    {
      global: {
        Notification,
        localStorage,
        sessionStorage,
        matchMedia,
        alert,
        confirm,
        prompt,
        ClipboardItem,
        open,
        queryLocalFonts
      },
      navigator: {
        clipboard
      }
    },
    BADGE_GLOBALS,
    DEVICE_GLOBALS,
    FILES_GLOBALS,
    INDEXED_DB_GLOBALS,
    MEDIA_GLOBALS,
    NETWORK_GLOBALS,
    ORIGIN_GLOBALS,
    RUNTIME_GLOBALS,
    SCREEN_GLOBALS,
    STORAGE_GLOBALS,
    WORKER_GLOBALS
  ];
  for (const group of groups) {
    for (const [name, value] of Object.entries(group.global)) {
      defineGlobal({
        target: globalThis,
        name,
        value
      });
    }

    for (const [name, value] of Object.entries(group.navigator)) {
      defineGlobal({
        target: globalThis.navigator,
        name,
        value
      });
    }

    for (const [name, get] of Object.entries(group.navigatorGetters ?? {})) {
      Object.defineProperty(globalThis.navigator, name, {
        get,
        configurable: true
      });
    }
  }
}
