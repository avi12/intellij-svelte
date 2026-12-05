// `fetch` through the proxy of the IDE's HTTP settings, by way of Node's own proxy support.

import http from "node:http";

import { holdUntilStop } from "#src/ide/session.js";
import { ProxyMode, ProxyScheme } from "#src/web-apis/runtime/enums.js";
import { proxy } from "#src/web-apis/runtime/proxy.js";
import type { ProxyConfig } from "#src/web-apis/runtime/proxy.js";

const NativeRequestFetch = globalThis.fetch;

let applied:
  | {
      key: string;
      restore: () => void;
    }
  | undefined;

/**
 * The environment Node reads a proxy from, or `null` for a direct connection. PAC scripts, auto detection and SOCKS
 * are not something Node can follow.
 */
export function proxyEnvironment({ mode, rules }: ProxyConfig) {
  const isUsable = mode === ProxyMode.FIXED_SERVERS && rules?.singleProxy.scheme === ProxyScheme.HTTP;
  if (!isUsable) {
    return null;
  }

  const { host, port } = rules.singleProxy;
  const address = `http://${host}:${port}`;
  return {
    HTTP_PROXY: address,
    HTTPS_PROXY: address,
    NO_PROXY: rules.bypassList.join(",")
  };
}

function restore() {
  applied?.restore();
  applied = undefined;
}

/** Points Node's global dispatcher where the IDE's settings say, only when they changed. */
export function applyProxy(config: ProxyConfig) {
  const environment = proxyEnvironment(config);
  const key = JSON.stringify(environment);
  if (applied?.key === key) {
    return;
  }

  restore();

  const isSupported = typeof http.setGlobalProxyFromEnv === "function";
  if (!environment || !isSupported) {
    return;
  }

  const undo = http.setGlobalProxyFromEnv(environment);
  const letGo = holdUntilStop(restore);
  applied = {
    key,
    restore() {
      letGo();
      undo();
    }
  };
}

/** Whether requests go through the IDE's proxy now. */
export function isProxied() {
  return applied !== undefined;
}

/**
 * The web's `fetch`, through the IDE's HTTP proxy when its settings name one. Needs a Node that has
 * `http.setGlobalProxyFromEnv`; an older one connects directly.
 *
 * @example
 *   const response = await fetch("https://example.com/data.json");
 */
export async function fetch(input: Parameters<typeof NativeRequestFetch>[0], init?: RequestInit) {
  const { value } = await proxy.settings.get({});
  applyProxy(value);
  return NativeRequestFetch(input, init);
}
