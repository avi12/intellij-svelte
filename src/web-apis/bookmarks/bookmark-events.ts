import { ideLink } from "#src/ide/connection.js";
import { WatchTopic } from "#src/protocol/areas/web/data/bookmarks.js";
import { BookmarksMessageType } from "#src/protocol/areas/web/data/bookmarks.js";
import { createChromeEvent } from "#src/web-apis/events.js";

import { createHostWatch } from "./host-watch.ts";
import { buildTree, diffTrees, ROOT_ID, withoutChildren } from "./tree.ts";
import type { BookmarkTreeNode } from "./tree.ts";

/** The tree as last seen, in the order reads were asked for; the host only says that something changed. */
let lastSeen: Promise<BookmarkTreeNode> | null = null;

/** The bookmark tree as the IDE has it now. */
export async function readTree() {
  return buildTree(await ideLink().sendMessage(BookmarksMessageType.READ_BOOKMARKS));
}

const hold = createHostWatch({
  topic: WatchTopic.BOOKMARKS,
  onStart() {
    lastSeen = readTree();
    lastSeen.catch((error: unknown) => console.error(error));
  }
});

export const created = createChromeEvent<[id: string, bookmark: BookmarkTreeNode]>({ start: hold });
export const removed = createChromeEvent<
  [
    id: string,
    removeInfo: {
      parentId: string;
      index: number;
      node: BookmarkTreeNode;
    }
  ]
>({ start: hold });
export const changed = createChromeEvent<
  [
    id: string,
    changeInfo: {
      title: string;
      url?: string;
    }
  ]
>({ start: hold });

async function report(before: BookmarkTreeNode, after: BookmarkTreeNode) {
  const changes = diffTrees({
    before,
    after
  });
  for (const { id, parentId = ROOT_ID, index = 0, ...rest } of changes.removed) {
    removed.dispatch(id, {
      parentId,
      index,
      node: {
        id,
        parentId,
        index,
        ...rest
      }
    });
  }

  for (const node of changes.created) {
    created.dispatch(node.id, withoutChildren(node));
  }

  for (const { id, title, url } of changes.changed) {
    changed.dispatch(id, {
      title,
      ...(url && {
        url
      })
    });
  }
}

/** Reads the tree again after the host said it changed, and dispatches what differs. */
export function routeBookmarksChanged() {
  const previous = lastSeen;
  if (!previous) {
    return;
  }

  const next = previous.then(async before => {
    const after = await readTree();
    await report(before, after);
    return after;
  });
  lastSeen = next.catch(() => previous);
  next.catch((error: unknown) => console.error(error));
}

/** Forgets the tree last seen, as the plugin stops. */
export function resetBookmarkEvents() {
  lastSeen = null;
}
