import type { Component } from "svelte";

import { holdUntilStop, runningPlugin } from "#src/ide/session.js";
import { embedSurfaceId } from "#src/protocol/areas/editor/embeds.js";
import { EmbedsMessageType } from "#src/protocol/areas/editor/embeds.js";

import { trackEmbedClose, untrackEmbedClose } from "./embed-closes.ts";
import { createReactiveProps } from "./embed-props.ts";
import { keepSticky, replaceLeftBehind, teardowns } from "./left-behind.ts";

let nextEmbed = 0;

/** What `mountEmbed` takes; `props` may be left out only for a component that needs none. */
export type EmbedOptions<Props extends object> = {
  component: Component<Props>;
  /** The absolute path of a file that is open in an editor. */
  path: string;
  /** The line the embed sits under, from zero. */
  afterLine: number;
  /**
   * Keeps the embed in view, like `position: sticky`: in its place under the line while that is on screen, and held
   * at the editor's top or bottom edge, over the code, while it is not.
   */
  isSticky?: boolean;
  /**
   * For a sticky embed whose component scrolls part of itself (a `ScrollPane` between a fixed top and bottom): it is
   * given the height there is, instead of being scrolled as a whole.
   */
  isSelfScrolling?: boolean;
  /**
   * For a sticky embed: the first line (from zero) of the code it is about, which ends at `afterLine`. Those lines get
   * the room first: the embed takes what is left of the visible area (at least about a third of it) and scrolls inside
   * itself. Without it, the embed is only capped to the visible height.
   */
  keepInViewFromLine?: number;
  // A component with no props types them as `Record<string, never>`, which the empty object satisfies.
  /** Runs once when the IDE removes the embed itself (its editor closed); not for `dispose()`. */
  onDispose?: () => void;
} & (Record<never, never> extends Props ? { props?: Props } : { props: Props });

/**
 * Shows a component inside the editor of a file, as a block under one of its
 * lines: as wide as the editor, as tall as its content. The file must be open
 * in an editor; the embed goes when that editor closes or the plugin stops.
 * In development, mounting a sticky component again in the same file after a hot
 * update disposed modules removes the copy the old code left behind.
 *
 * @param embed - The component (with `props`, when it has any), the absolute path of the file, the line (from zero)
 *   it sits under, and `onDispose` for an editor that closes it.
 * @returns A handle: `update(props)` changes props in place, `moveTo({ path?, afterLine, keepInViewFromLine? })` moves the embed, `dispose()` removes it.
 * @example
 * const path = "C:/project/src/main.ts";
 * const embed = await mountEmbed({ component: Note, props: { text: "Start here" }, path, afterLine: 4 });
 * embed.update({ text: "Now here" });
 * await embed.dispose();
 */
export async function mountEmbed<Props extends object>({
  component,
  props,
  path,
  afterLine,
  isSticky,
  isSelfScrolling,
  keepInViewFromLine,
  onDispose
}: EmbedOptions<Props>) {
  const { link, surfaces } = runningPlugin();
  const surface = embedSurfaceId(nextEmbed);
  nextEmbed += 1;
  // The host opens the surface like any other, and a surface mounts its component with no props: these are bound
  // here. Props left out are the empty object, which the options allow only for a component that needs none.
  const reactive = createReactiveProps<Props>(props ?? {});
  surfaces.set(surface, internals => component(internals, reactive.props));

  async function place() {
    try {
      return await link.sendMessage(EmbedsMessageType.EMBED_SURFACE, {
        path,
        afterLine,
        surface,
        isSticky,
        isSelfScrolling,
        keepInViewFromLine
      });
    } catch (error) {
      surfaces.delete(surface);
      throw error;
    }
  }

  const teardownsBefore = teardowns();
  const { embedId } = await place();
  let isDisposed = false;
  let isReplaced = false;
  const sticky = isSticky
    ? keepSticky({
        component,
        path,
        isSelfScrolling: isSelfScrolling ?? false,
        teardowns: teardownsBefore,
        async replace() {
          isReplaced = true;
          await dispose();
        }
      })
    : undefined;
  const letGo = holdUntilStop(() => {
    sticky?.forget();
    untrackEmbedClose(surface);
    surfaces.delete(surface);
    link.notify(EmbedsMessageType.DISPOSE_EMBED, { embedId });
  });
  trackEmbedClose({
    surface,
    onClose() {
      isDisposed = true;
      sticky?.forget();
      letGo();
      surfaces.delete(surface);
      onDispose?.();
    }
  });

  async function dispose() {
    if (isDisposed) {
      return;
    }

    isDisposed = true;
    sticky?.forget();
    untrackEmbedClose(surface);
    letGo();
    surfaces.delete(surface);
    await link.sendMessage(EmbedsMessageType.DISPOSE_EMBED, { embedId });
  }

  if (isSticky) {
    await replaceLeftBehind({
      component,
      path,
      isSelfScrolling: isSelfScrolling ?? false
    });
  }

  return {
    /** Changes some of the component's props in place: the parts that read them redraw, nothing is mounted again. */
    update(changes: Partial<Props>) {
      reactive.update(changes);
    },
    /**
     * Moves the live embed under another line, and into another file when `path` is given. The component keeps its
     * state: nothing is mounted again. `keepInViewFromLine` belongs to the new place: left out, no lines are kept.
     *
     * @example
     * await embed.moveTo({ afterLine: 12 });
     * await embed.moveTo({ path: "C:/project/src/other.ts", afterLine: 3 });
     */
    async moveTo({
      path: toPath,
      afterLine: toLine,
      keepInViewFromLine: toKeptLine
    }: {
      path?: string;
      afterLine: number;
      keepInViewFromLine?: number;
    }) {
      // Whoever still holds a replaced embed is old code: an error here would have it mount another one
      if (isReplaced) {
        return;
      }

      if (isDisposed) {
        throw new Error("This embed was disposed: mount a new one with mountEmbed instead of moving it");
      }

      await link.sendMessage(EmbedsMessageType.MOVE_EMBED, {
        embedId,
        path: toPath,
        afterLine: toLine,
        keepInViewFromLine: toKeptLine
      });

      if (sticky && toPath !== undefined) {
        sticky.entry.path = toPath;
      }
    },
    dispose
  };
}
