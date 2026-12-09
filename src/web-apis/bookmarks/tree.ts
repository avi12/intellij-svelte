// The pure part of chrome.bookmarks: the IDE's groups as a bookmark tree, its ids, searching and what changed.

import type { BookmarkGroupSnapshot } from "#src/protocol/areas/web/data/bookmarks.js";

import type { BookmarkMnemonic } from "./enums.ts";
import { toFileUrl } from "./file-urls.ts";

export const ROOT_ID = "0";

/** A node of `chrome.bookmarks`: the root, a folder (an IntelliJ bookmark group) or a bookmark. */
export interface BookmarkTreeNode {
  /** Derived from the group's name (and the URL), so it lasts across restarts and changes with either. */
  id: string;
  parentId?: string;
  index?: number;
  /** A group's name, or a bookmark's description (empty when it has none). */
  title: string;
  /** A `file:` URL, with `#L12` for a line; folders have none. */
  url?: string;
  children?: BookmarkTreeNode[];
  /** IntelliJ's: whether new bookmarks go to this group. */
  isDefault?: boolean;
  /** IntelliJ's: the digit or letter that jumps to the bookmark. */
  mnemonic?: BookmarkMnemonic;
}

/** What `search` takes besides a string: `url` and `title` match exactly, `query` by words. */
export interface BookmarkSearchQuery {
  query?: string;
  url?: string;
  title?: string;
}

/** What differs between two trees. */
interface BookmarkChanges {
  created: BookmarkTreeNode[];
  removed: BookmarkTreeNode[];
  changed: BookmarkTreeNode[];
}

/** The id of a group's folder. */
export function folderIdOf(group: string) {
  return JSON.stringify([group]);
}

/** The id of a bookmark in a group. */
export function bookmarkIdOf({ group, url }: { group: string; url: string }) {
  return JSON.stringify([group, url]);
}

/** The root of the tree the groups make. */
export function buildTree(groups: BookmarkGroupSnapshot[]) {
  const root: BookmarkTreeNode = {
    id: ROOT_ID,
    title: "",
    children: groups.map(({ name, isDefault, bookmarks }, index) => {
      const parentId = folderIdOf(name);
      return {
        id: parentId,
        parentId: ROOT_ID,
        index,
        title: name,
        isDefault,
        children: bookmarks.map(({ path, line, title, mnemonic }, childIndex) => {
          const url = toFileUrl({
            file: path,
            line
          });
          return {
            id: bookmarkIdOf({
              group: name,
              url
            }),
            parentId,
            index: childIndex,
            title,
            url,
            ...(mnemonic && {
              mnemonic
            })
          };
        })
      };
    })
  };
  return root;
}

/** Every node below `node`, parents before their children. */
function descendantsOf(root: BookmarkTreeNode) {
  const found: BookmarkTreeNode[] = [];
  const pending = [root];
  for (let node = pending.pop(); node; node = pending.pop()) {
    if (node !== root) {
      found.push(node);
    }

    pending.push(...(node.children ?? []).toReversed());
  }

  return found;
}

/** The node of an id; an id nothing has throws, as Chrome rejects it. */
export function findNode({ root, id }: { root: BookmarkTreeNode; id: string }) {
  const node = [root, ...descendantsOf(root)].find(candidate => candidate.id === id);
  if (!node) {
    throw new Error(`Can't find bookmark for id ${id}: read ids from bookmarks.getTree or search`);
  }

  return node;
}

/** A node without its children, as `get`, `search` and `getChildren` answer. */
export function withoutChildren({ children: _, ...node }: BookmarkTreeNode) {
  const bare: BookmarkTreeNode = node;
  return bare;
}

/** The nodes that match, as `chrome.bookmarks.search` does. */
export function searchTree({ root, query }: { root: BookmarkTreeNode; query: string | BookmarkSearchQuery }) {
  const { query: text, url, title } = typeof query === "string" ? { query } : query;
  const words = text?.toLowerCase().split(/\s+/u).filter(Boolean) ?? [];
  const hasCriteria = words.length > 0 || url !== undefined || title !== undefined;
  if (!hasCriteria) {
    return [];
  }

  return descendantsOf(root)
    .filter(node => {
      const haystack = `${node.title} ${node.url ?? ""}`.toLowerCase();
      const isUrlMatch = url === undefined || node.url === url;
      const isTitleMatch = title === undefined || node.title === title;
      return isUrlMatch && isTitleMatch && words.every(word => haystack.includes(word));
    })
    .map(withoutChildren);
}

/** A node that was created or removed with its folder is not named on its own, as Chrome does. */
export function diffTrees({ before, after }: { before: BookmarkTreeNode; after: BookmarkTreeNode }) {
  const old = new Map(descendantsOf(before).map(node => [node.id, node]));
  const now = new Map(descendantsOf(after).map(node => [node.id, node]));
  const changes: BookmarkChanges = {
    created: [...now.values()].filter(
      ({ id, parentId = ROOT_ID }) => !old.has(id) && (parentId === ROOT_ID || old.has(parentId))
    ),
    removed: [...old.values()].filter(
      ({ id, parentId = ROOT_ID }) => !now.has(id) && (parentId === ROOT_ID || now.has(parentId))
    ),
    changed: [...now.values()].filter(node => {
      const previous = old.get(node.id);
      return previous !== undefined && (previous.title !== node.title || previous.mnemonic !== node.mnemonic);
    })
  };
  return changes;
}
