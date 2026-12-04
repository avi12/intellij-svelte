import type { Component } from "svelte";

import type { ActionHandler } from "#src/pipeline/kinds/actions/action.js";
import type { IdeLink } from "#src/protocol/link.js";
import type { createOpsHost } from "#src/renderer/ops-host.js";

/** What a feature is given to attach itself to a running plugin. */
export interface PluginFeatureContext {
  /** The link to the host: a feature listens with `onMessage` to the messages of its area. */
  readonly link: IdeLink;

  /** The renderer and its commits, for a feature that mounts components. */
  readonly host: ReturnType<typeof createOpsHost>;

  /** Settles once the host has answered and `setup` has run; a handler that runs the plugin's code awaits it. */
  readonly connected: Promise<undefined>;

  /** The component of each surface the host may open, by surface id; a feature that owns surfaces adds its own. */
  readonly surfaces: Map<string, Component>;

  /** What a feature that owns actions of its own runs for each, by action id. */
  readonly actions: Map<string, ActionHandler>;

  /** What finds the component of a surface `surfaces` does not name, for surfaces made as the IDE asks. */
  readonly surfaceResolvers: Set<SurfaceResolver>;
}

/** The component of a surface, or `undefined` for a surface that is not the resolver's. */
export type SurfaceResolver = (surface: string) => Promise<Component | undefined> | undefined;

/**
 * One area's share of a running plugin: it is called once, before the
 * handshake, attaches its inbound handlers, and may return what undoes it
 * when the plugin stops. An entrypoint kind lists the features its
 * entrypoints need in the generated entry, so an unused one is not bundled.
 */
export type PluginFeature = (context: PluginFeatureContext) => void | (() => void);
