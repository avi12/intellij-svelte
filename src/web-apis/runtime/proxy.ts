import { ideLink } from "#src/ide/connection.js";
import type { HostProxy } from "#src/protocol/areas/web/runtime/runtime.js";
import { RuntimeMessageType } from "#src/protocol/areas/web/runtime/runtime.js";

import { LevelOfControl, ProxyMode } from "./enums.ts";
import type { ProxyScheme } from "./enums.ts";

/** A proxy setting in Chrome's shape. */
export interface ProxyConfig {
  mode: ProxyMode;
  pacScript?: {
    url: string;
  };
  rules?: {
    singleProxy: {
      scheme: ProxyScheme;
      host: string;
      port: number;
    };
    bypassList: string[];
  };
}

function toConfig({ mode, pacUrl, server }: HostProxy) {
  const config: ProxyConfig = { mode };
  const hasScript = mode === ProxyMode.PAC_SCRIPT && pacUrl !== null;
  if (hasScript) {
    config.pacScript = {
      url: pacUrl
    };
  }

  const hasServer = mode === ProxyMode.FIXED_SERVERS && server !== null;
  if (hasServer) {
    const { scheme, host, port, bypassList } = server;
    config.rules = {
      singleProxy: {
        scheme,
        host,
        port
      },
      bypassList
    };
  }

  return config;
}

/**
 * `chrome.proxy`, read only: the proxy of the IDE's HTTP settings, for a plugin that makes its own connections.
 * Passwords stay in the IDE.
 *
 * @example
 *   const { value } = await proxy.settings.get({});
 *   if (value.mode === ProxyMode.FIXED_SERVERS) console.error(value.rules?.singleProxy.host);
 */
export const proxy = {
  settings: {
    /**
     * The proxy the IDE is set to; Chrome's `incognito` detail has no meaning here.
     *
     * @example
     *   const { value, levelOfControl } = await proxy.settings.get({});
     */
    async get(_details: Record<never, never> = {}) {
      const value = toConfig(await ideLink().sendMessage(RuntimeMessageType.READ_PROXY));
      return {
        value,
        levelOfControl: LevelOfControl.NOT_CONTROLLABLE
      };
    }
  }
};
