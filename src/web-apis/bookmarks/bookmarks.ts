import { z } from "zod";

import { ideLink } from "#src/ide/connection.js";
import type { BookmarkPlace } from "#src/protocol/areas/web/data/bookmarks.js";
import { BookmarksMessageType } from "#src/protocol/areas/web/data/bookmarks.js";

import { changed, created, readTree, removed } from "./bookmark-events.ts";
import { BookmarkMnemonic } from "./enums.ts";
import { fromFileUrl, toFileUrl } from "./file-urls.ts";
import { bookmarkIdOf, findNode, folderIdOf, ROOT_ID, searchTree, withoutChildren } from "./tree.ts";
import type { BookmarkSearchQuery, BookmarkTreeNode } from "./tree.ts";

const createSchema = z.object({
  parentId: z.string().optional(),
  title: z.string().optional(),
  url: z.string().optional(),
  mnemonic: z.enum(BookmarkMnemonic).optional()
});

const updateSchema = z.object({
  title: z.string().optional(),
  url: z.string().optional(),
  mnemonic: z.enum(BookmarkMnemonic).nullable().optional(),
  isDefault: z.literal(true).optional()
});

/** What `create` takes: a bookmark with a `url`, a folder without one. */
export type BookmarkCreateArg = z.infer<typeof createSchema>;
/** What `update` changes; `mnemonic: null` takes it away, `isDefault` applies to folders. */
export type BookmarkUpdateArg = z.infer<typeof updateSchema>;

/** The node of an id in the tree as it is now. */
async function nodeOf(id: string) {
  return findNode({
    root: await readTree(),
    id
  });
}

/** A folder's name; the root and bookmarks are not folders. */
async function groupOf(folderId: string) {
  const { title, url } = await nodeOf(folderId);
  const isFolder = folderId !== ROOT_ID && url === undefined;
  if (!isFolder) {
    throw new Error(`${folderId} is not a folder: bookmarks go into a bookmark group`);
  }

  return title;
}

/** Where the host finds the bookmark behind a node. */
async function placeOf({ parentId = ROOT_ID, url = "" }: BookmarkTreeNode) {
  const { file, line } = fromFileUrl(url);
  const place: BookmarkPlace = {
    group: await groupOf(parentId),
    path: file,
    line
  };
  return place;
}

async function addBookmark({
  group,
  url,
  title,
  mnemonic
}: {
  group: string | null;
  url: string;
  title: string;
  mnemonic: BookmarkMnemonic | null;
}) {
  const { file, line } = fromFileUrl(url);
  const usedGroup = await ideLink().sendMessage(BookmarksMessageType.ADD_BOOKMARK, {
    group,
    path: file,
    line,
    title,
    mnemonic
  });
  return nodeOf(
    bookmarkIdOf({
      group: usedGroup,
      url: toFileUrl({
        file,
        line
      })
    })
  );
}

/** A bookmark when there is a `url`, otherwise a folder. */
async function create(bookmark: BookmarkCreateArg) {
  const { parentId, title = "", url, mnemonic = null } = createSchema.parse(bookmark);
  if (url === undefined) {
    const isNested = parentId !== undefined && parentId !== ROOT_ID;
    if (isNested) {
      throw new Error("IntelliJ bookmark groups don't nest: create folders without a parentId");
    }

    await ideLink().sendMessage(BookmarksMessageType.ADD_BOOKMARK_GROUP, { name: title });
    return nodeOf(folderIdOf(title));
  }

  return addBookmark({
    group: parentId === undefined ? null : await groupOf(parentId),
    url,
    title,
    mnemonic
  });
}

async function updateFolder({ id, changes }: { id: string; changes: BookmarkUpdateArg }) {
  const name = await groupOf(id);
  if (changes.url !== undefined || changes.mnemonic !== undefined) {
    throw new Error("A folder has no url or mnemonic: update its title or isDefault");
  }

  await ideLink().sendMessage(BookmarksMessageType.CHANGE_BOOKMARK_GROUP, {
    name,
    newName: changes.title ?? null,
    shouldBeDefault: changes.isDefault ?? false
  });
  return withoutChildren(await nodeOf(folderIdOf(changes.title ?? name)));
}

/** Changes a bookmark or a folder; a new `url` makes a new bookmark, with a new id. */
async function update(id: string, changes: BookmarkUpdateArg) {
  const parsed = updateSchema.parse(changes);
  const node = await nodeOf(id);
  if (node.url === undefined) {
    return updateFolder({
      id,
      changes: parsed
    });
  }

  const place = await placeOf(node);
  const { title, url = node.url, mnemonic } = parsed;
  if (url !== node.url) {
    // A bookmark is its file and line, so moving it makes a new one
    const replacement = await addBookmark({
      group: place.group,
      url,
      title: title ?? node.title,
      mnemonic: mnemonic === undefined ? (node.mnemonic ?? null) : mnemonic
    });
    await ideLink().sendMessage(BookmarksMessageType.REMOVE_BOOKMARK, place);
    return replacement;
  }

  await ideLink().sendMessage(BookmarksMessageType.CHANGE_BOOKMARK, {
    ...place,
    title: title ?? null,
    mnemonic: mnemonic ?? null,
    isMnemonicChanged: mnemonic !== undefined
  });
  return nodeOf(id);
}

/** Moves a bookmark to another folder; its id changes with the folder. */
async function move(id: string, { parentId }: { parentId: string }) {
  const node = await nodeOf(id);
  if (node.url === undefined) {
    throw new Error("IntelliJ bookmark groups don't nest, so a folder can't be moved");
  }

  if (node.parentId === parentId) {
    return node;
  }

  const place = await placeOf(node);
  const moved = await addBookmark({
    group: await groupOf(parentId),
    url: node.url,
    title: node.title,
    mnemonic: node.mnemonic ?? null
  });
  await ideLink().sendMessage(BookmarksMessageType.REMOVE_BOOKMARK, place);
  return moved;
}

async function removeNode({ id, isRecursive }: { id: string; isRecursive: boolean }) {
  const node = await nodeOf(id);
  if (node.url !== undefined) {
    await ideLink().sendMessage(BookmarksMessageType.REMOVE_BOOKMARK, await placeOf(node));
    return;
  }

  const name = await groupOf(id);
  const hasChildren = Boolean(node.children?.length);
  if (hasChildren && !isRecursive) {
    throw new Error("Can't remove non-empty folder: use bookmarks.removeTree");
  }

  await ideLink().sendMessage(BookmarksMessageType.REMOVE_BOOKMARK_GROUP, { name });
}

/**
 * `chrome.bookmarks` over IntelliJ's bookmarks: folders are bookmark groups (one level), URLs are `file:` with `#L12`.
 *
 * @example
 *   const [folder] = await bookmarks.search({ title: "My project" });
 *   await bookmarks.create({ parentId: folder?.id, url: "file:///C:/project/main.ts#L12", title: "Entry" });
 *   bookmarks.onCreated.addListener((id, node) => console.error(id, node.url));
 */
export const bookmarks = {
  getTree: async () => [await readTree()],
  getSubTree: async (id: string) => [await nodeOf(id)],
  async getChildren(id: string) {
    const { children = [] } = await nodeOf(id);
    return children.map(withoutChildren);
  },
  async get(idOrIdList: string | string[]) {
    const root = await readTree();
    return [idOrIdList].flat().map(id =>
      withoutChildren(
        findNode({
          root,
          id
        })
      )
    );
  },
  search: async (query: string | BookmarkSearchQuery) =>
    searchTree({
      root: await readTree(),
      query
    }),
  create,
  update,
  move,
  remove: (id: string) =>
    removeNode({
      id,
      isRecursive: false
    }),
  removeTree: (id: string) =>
    removeNode({
      id,
      isRecursive: true
    }),
  onCreated: created.event,
  onRemoved: removed.event,
  onChanged: changed.event
};
