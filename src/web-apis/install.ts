import { Notification } from "./notifications/notification.ts";
import { clipboard } from "./page/clipboard.ts";
import { alert, confirm, prompt } from "./page/dialogs.ts";
import { matchMedia } from "./page/match-media.ts";
import { localStorage, sessionStorage } from "./storage/storage.ts";

function defineGlobal({ target, name, value }: { target: object; name: string; value: unknown }) {
  Object.defineProperty(target, name, {
    value,
    configurable: true,
    writable: true
  });
}

/**
 * Puts the web APIs where a browser has them: `Notification`, `localStorage`,
 * `sessionStorage`, `matchMedia`, `alert`, `confirm`, `prompt` on the global
 * scope and `navigator.clipboard`. The entry the build generates calls this
 * once; a plugin that prefers explicit imports takes the same objects from
 * `intellij-svelte/web-apis` and bundles only those.
 */
export function installWebApis() {
  const globals = {
    Notification,
    localStorage,
    sessionStorage,
    matchMedia,
    alert,
    confirm,
    prompt
  };
  for (const [name, value] of Object.entries(globals)) {
    defineGlobal({
      target: globalThis,
      name,
      value
    });
  }

  defineGlobal({
    target: globalThis.navigator,
    name: "clipboard",
    value: clipboard
  });
}
