import { onEditorClosed } from "#src/ide/editor/documents/documents.js";
import { holdUntilStop, runForPluginLifetime } from "#src/ide/session.js";
import type { ProviderKind } from "#src/protocol/areas/language/document/providers.js";
import type { IdeLink } from "#src/protocol/link.js";
import { MessageType } from "#src/protocol/names/message-type.js";

import { createMediaWatch } from "./media-watch.ts";

const watches = new WeakMap<IdeLink, ReturnType<typeof createMediaWatch>>();

/**
 * The one media watch of a running plugin: every provider runner shares it, so a directory is watched once whoever
 * reads from it. It ends when the plugin stops, and what it tells the host is the existing `refreshProviders`.
 *
 * @param link - The link to the host.
 * @returns The watch.
 * @example
 *   const watch = mediaWatchOf(link);
 */
export function mediaWatchOf(link: IdeLink) {
  const known = watches.get(link);
  if (known !== undefined) {
    return known;
  }

  const watch = runForPluginLifetime(() => {
    const created = createMediaWatch({
      notify: (kind: ProviderKind) => link.notify(MessageType.REFRESH_PROVIDERS, { kind }),
      onEditorClosed: listener => onEditorClosed(listener)
    });
    holdUntilStop(() => {
      created.close();
      watches.delete(link);
    });
    return created;
  });
  watches.set(link, watch);
  return watch;
}
