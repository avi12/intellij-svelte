import type { Component } from "svelte";

import type { PluginFeatureContext } from "#src/app/feature.js";

/** A widget of a `.toolbar.svelte` entrypoint: the id of its action, which names its surface, and its component. */
interface ToolbarWidgetBinding {
  readonly id: string;
  readonly component: Component;
}

/**
 * Connects the widgets of the `.toolbar.svelte` files: each one's component fills the surface its action shows in
 * the top bar. The build lists this in the generated entry; plugin code never calls it.
 *
 * @example
 *   toolbarWidgetsFeature([{ id: "com.example.todo.counter.toolbar", component: Counter }]);
 *
 * @param bindings - Each widget by the id of its action, with its component.
 * @returns The feature `runPlugin` attaches.
 */
export function toolbarWidgetsFeature(bindings: readonly ToolbarWidgetBinding[]) {
  return ({ surfaces }: Pick<PluginFeatureContext, "surfaces">) => {
    for (const { id, component } of bindings) {
      surfaces.set(id, component);
    }

    return () => {
      for (const { id } of bindings) {
        surfaces.delete(id);
      }
    };
  };
}
