import { defineAction } from "intellij-svelte/entrypoints";
import type { EditorPreviewsController } from "intellij-svelte/entrypoints";
import { setStatusBarMessage } from "intellij-svelte/ide";

let todoPreviews: EditorPreviewsController | undefined;

/**
 * Keeps the controller of the todo previews (`todos.previews.ts`), for this action to toggle them.
 *
 * @example
 * onPreviews: keepTodoPreviews
 * @param controller - What `onPreviews` was given.
 */
export function keepTodoPreviews(controller: EditorPreviewsController) {
  todoPreviews = controller;
}

export const action = defineAction({
  text: "Toggle Todo Previews",
  async run() {
    if (todoPreviews === undefined) {
      return;
    }

    todoPreviews.enabled = !todoPreviews.enabled;
    await setStatusBarMessage(todoPreviews.enabled ? "Todo previews on" : "Todo previews off");
  }
});
