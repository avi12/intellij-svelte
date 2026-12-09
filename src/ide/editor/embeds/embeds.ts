import type { Component } from "svelte";

import { holdUntilStop, runningPlugin } from "#src/ide/session.js";
import { embedSurfaceId } from "#src/protocol/areas/editor/embeds.js";
import { MessageType } from "#src/protocol/names/message-type.js";

import { trackEmbedClose, untrackEmbedClose } from "./embed-closes.ts";
import { createReactiveProps } from "./embed-props.ts";

let nextEmbed = 0;

/** What `mountEmbed` takes; `props` may be left out only for a component that needs none. */
export type EmbedOptions<Props extends object> = {
  component: Component<Props>;
  /** The absolute path of a file that is open in an editor. */
  path: string;
  /** The line the embed sits under, from zero. */
  afterLine: number;
  // A component with no props types them as `Record<string, never>`, which the empty object satisfies.
  /** Runs once when the IDE removes the embed itself (its editor closed); not for `dispose()`. */
  onDispose?: () => void;
} & (Record<never, never> extends Props ? { props?: Props } : { props: Props });

/**
 * Shows a component inside the editor of a file, as a block under one of its
 * lines: as wide as the editor, as tall as its content. The file must be open
 * in an editor; the embed goes when that editor closes or the plugin stops.
 *
 * @param embed - The component (with `props`, when it has any), the absolute path of the file, the line (from zero)
 *   it sits under, and `onDispose` for an editor that closes it.
 * @returns A handle: `update(props)` changes props in place, `moveTo({ path?, afterLine })` moves the embed, `dispose()` removes it.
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
      return await link.sendMessage(MessageType.EMBED_SURFACE, {
        path,
        afterLine,
        surface
      });
    } catch (error) {
      surfaces.delete(surface);
      throw error;
    }
  }

  const { embedId } = await place();
  let isDisposed = false;
  const letGo = holdUntilStop(() => {
    untrackEmbedClose(surface);
    surfaces.delete(surface);
    link.notify(MessageType.DISPOSE_EMBED, { embedId });
  });
  trackEmbedClose({
    surface,
    onClose() {
      isDisposed = true;
      letGo();
      surfaces.delete(surface);
      onDispose?.();
    }
  });
  return {
    /** Changes some of the component's props in place: the parts that read them redraw, nothing is mounted again. */
    update(changes: Partial<Props>) {
      reactive.update(changes);
    },
    /**
     * Moves the live embed under another line, and into another file when `path` is given. The component keeps its
     * state: nothing is mounted again.
     *
     * @example
     * await embed.moveTo({ afterLine: 12 });
     * await embed.moveTo({ path: "C:/project/src/other.ts", afterLine: 3 });
     */
    async moveTo({ path: toPath, afterLine: toLine }: { path?: string; afterLine: number }) {
      if (isDisposed) {
        throw new Error("This embed was disposed: mount a new one with mountEmbed instead of moving it");
      }

      await link.sendMessage(MessageType.MOVE_EMBED, {
        embedId,
        path: toPath,
        afterLine: toLine
      });
    },
    async dispose() {
      if (isDisposed) {
        return;
      }

      isDisposed = true;
      untrackEmbedClose(surface);
      letGo();
      surfaces.delete(surface);
      await link.sendMessage(MessageType.DISPOSE_EMBED, { embedId });
    }
  };
}
