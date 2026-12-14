import { unmount } from "svelte";

import type { PluginFeatureContext } from "#src/app/feature.js";
import { mountOnTree } from "#src/dom/document.js";
import { routeEmbedClose } from "#src/ide/editor/embeds/embed-closes.js";
import { RenderingMessageType } from "#src/protocol/areas/ui/rendering.js";
import { mountingSurface } from "#src/renderer/surface-mount.js";

/** Mounts the component of a surface when the host opens it, and unmounts it when the host closes it. */
export function surfacesFeature({ link, host, connected, surfaces, surfaceResolvers }: PluginFeatureContext) {
  const mounted = new Map<string, () => void>();
  /** The surfaces the host has open: one that closes while its component is being found is not mounted. */
  const open = new Set<string>();

  function closeSurface(surface: string) {
    mounted.get(surface)?.();
    mounted.delete(surface);
  }

  async function resolve(surface: string) {
    for (const resolver of surfaceResolvers) {
      const found = resolver(surface);
      if (found) {
        return found;
      }
    }

    return undefined;
  }

  link.onMessage(RenderingMessageType.SURFACE_OPENED, async ({ data: { surface } }) => {
    open.add(surface);
    await connected;
    const component = surfaces.get(surface) ?? (await resolve(surface));
    if (!open.has(surface)) {
      routeEmbedClose(surface);
      return;
    }

    if (!component) {
      throw new Error(`no component is registered for tool window "${surface}"`);
    }

    closeSurface(surface);
    const fragment = host.renderer.createFragment();
    host.bindSurface({
      fragment,
      surface
    });
    const instance = mountingSurface({
      surface,
      mount: () =>
        mountOnTree({
          component,
          props: {},
          renderer: host.renderer,
          target: fragment
        })
    });
    mounted.set(surface, () => {
      void unmount(instance);
      host.unbindSurface(fragment);
    });
  });
  link.onMessage(RenderingMessageType.SURFACE_CLOSED, ({ data: { surface } }) => {
    open.delete(surface);
    closeSurface(surface);
    routeEmbedClose(surface);
  });

  return () => {
    for (const surface of mounted.keys()) {
      closeSurface(surface);
    }
  };
}
