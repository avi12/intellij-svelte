import { unmount } from "svelte";

import type { PluginFeatureContext } from "#src/app/feature.js";
import { mountOnTree } from "#src/dom/document.js";
import { routeEmbedClose } from "#src/ide/editor/embed-closes.js";
import { MessageType } from "#src/protocol/names/message-type.js";

/** Mounts the component of a surface when the host opens it, and unmounts it when the host closes it. */
export function surfacesFeature({ link, host, connected, surfaces }: PluginFeatureContext) {
  const mounted = new Map<string, () => void>();

  function closeSurface(surface: string) {
    mounted.get(surface)?.();
    mounted.delete(surface);
  }

  link.onMessage(MessageType.SURFACE_OPENED, async ({ data: { surface } }) => {
    await connected;
    const component = surfaces.get(surface);
    if (!component) {
      throw new Error(`no component is registered for tool window "${surface}"`);
    }

    closeSurface(surface);
    const fragment = host.renderer.createFragment();
    host.bindSurface({
      fragment,
      surface
    });
    const instance = mountOnTree({
      component,
      props: {},
      renderer: host.renderer,
      target: fragment
    });
    mounted.set(surface, () => {
      void unmount(instance);
      host.unbindSurface(fragment);
    });
  });
  link.onMessage(MessageType.SURFACE_CLOSED, ({ data: { surface } }) => {
    closeSurface(surface);
    routeEmbedClose(surface);
  });

  return () => {
    for (const surface of mounted.keys()) {
      closeSurface(surface);
    }
  };
}
