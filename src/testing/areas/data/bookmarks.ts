import { WatchTopic } from "#src/protocol/areas/web/data/bookmarks.js";
import type {
  BookmarkGroupSnapshot,
  BookmarkPlace,
  ClosedFile,
  RecentProject
} from "#src/protocol/areas/web/data/bookmarks.js";
import { BookmarksMessageType } from "#src/protocol/areas/web/data/bookmarks.js";
import type { FakeAreaContext } from "#src/testing/areas/runtime/context.js";

const DEFAULT_GROUP = "Bookmarks";

/** What the fake IDE answers, and the moves a test can make, for chrome.bookmarks, chrome.history and chrome.sessions. */
export function bookmarksFake({ host, settle }: FakeAreaContext) {
  const groups: BookmarkGroupSnapshot[] = [];
  let visited: string[] = [];
  let closed: ClosedFile[] = [];
  let projects: RecentProject[] = [];
  const watched = new Set<WatchTopic>();
  let nextClosedId = 1;

  function requireGroup(name: string) {
    const group = groups.find(candidate => candidate.name === name);
    if (!group) {
      throw new Error(`No bookmark group "${name}"`);
    }

    return group;
  }

  function addGroup(name: string) {
    if (groups.some(group => group.name === name)) {
      throw new Error(`A bookmark group "${name}" already exists`);
    }

    const group = {
      name,
      isDefault: groups.length === 0,
      bookmarks: []
    };
    groups.push(group);
    return group;
  }

  function locate({ group, path, line }: BookmarkPlace) {
    const { bookmarks } = requireGroup(group);
    const index = bookmarks.findIndex(entry => entry.path === path && entry.line === line);
    const entry = bookmarks[index];
    if (!entry) {
      throw new Error(`No bookmark of ${path} in "${group}"`);
    }

    return {
      bookmarks,
      index,
      entry
    };
  }

  async function bookmarksChanged() {
    if (watched.has(WatchTopic.BOOKMARKS)) {
      await host.sendMessage(BookmarksMessageType.BOOKMARKS_CHANGED);
    }
  }

  async function closedFilesChanged() {
    if (watched.has(WatchTopic.CLOSED_FILES)) {
      await host.sendMessage(BookmarksMessageType.CLOSED_FILES_CHANGED);
    }
  }

  /** Answers first, then says what changed, as the IDE's listeners do. */
  function announce() {
    setImmediate(bookmarksChanged);
  }

  host.onMessage(BookmarksMessageType.WATCH_HOST, ({ data: { topic, isWatching } }) => {
    if (isWatching) {
      watched.add(topic);
    } else {
      watched.delete(topic);
    }
  });
  host.onMessage(BookmarksMessageType.READ_BOOKMARKS, () => structuredClone(groups));
  host.onMessage(BookmarksMessageType.ADD_BOOKMARK_GROUP, ({ data }) => {
    addGroup(data.name);
    announce();
  });
  host.onMessage(BookmarksMessageType.CHANGE_BOOKMARK_GROUP, ({ data: { name, newName, shouldBeDefault } }) => {
    const group = requireGroup(name);
    group.name = newName ?? name;

    if (shouldBeDefault) {
      for (const other of groups) {
        other.isDefault = other === group;
      }
    }

    announce();
  });
  host.onMessage(BookmarksMessageType.REMOVE_BOOKMARK_GROUP, ({ data }) => {
    groups.splice(groups.indexOf(requireGroup(data.name)), 1);
    announce();
  });
  host.onMessage(BookmarksMessageType.ADD_BOOKMARK, ({ data: { group: name, ...entry } }) => {
    const group =
      name === null ? (groups.find(({ isDefault }) => isDefault) ?? addGroup(DEFAULT_GROUP)) : requireGroup(name);
    const isThere = group.bookmarks.some(({ path, line }) => path === entry.path && line === entry.line);
    if (isThere) {
      throw new Error(`${entry.path} is already bookmarked in "${group.name}"`);
    }

    group.bookmarks.push(entry);
    announce();
    return group.name;
  });
  host.onMessage(BookmarksMessageType.CHANGE_BOOKMARK, ({ data }) => {
    const { entry } = locate(data);
    entry.title = data.title ?? entry.title;

    if (data.isMnemonicChanged) {
      entry.mnemonic = data.mnemonic;
    }

    announce();
  });
  host.onMessage(BookmarksMessageType.REMOVE_BOOKMARK, ({ data }) => {
    const { bookmarks, index } = locate(data);
    bookmarks.splice(index, 1);
    announce();
  });
  host.onMessage(BookmarksMessageType.READ_HISTORY, () => visited);
  host.onMessage(BookmarksMessageType.DELETE_HISTORY, ({ data: { path } }) => {
    visited = path === null ? [] : visited.filter(file => file !== path);
  });
  host.onMessage(BookmarksMessageType.READ_CLOSED_FILES, () => closed);
  host.onMessage(BookmarksMessageType.RESTORE_CLOSED_FILE, ({ data: { id } }) => {
    const restored = id === null ? closed[0] : closed.find(file => file.id === id);
    closed = closed.filter(file => file !== restored);
    return restored ?? null;
  });
  host.onMessage(BookmarksMessageType.READ_RECENT_PROJECTS, () => projects);

  return {
    /** The IDE's side of bookmarks, history, closed files and recent projects. */
    bookmarks: {
      /** The groups as the IDE holds them: change them, then call `changed`. */
      groups,
      watched,
      async changed() {
        await bookmarksChanged();
        await settle();
      },
      /** Plays the user opening a file. */
      async visit(file: string) {
        visited = [file, ...visited.filter(other => other !== file)];

        if (watched.has(WatchTopic.VISITS)) {
          await host.sendMessage(BookmarksMessageType.FILE_VISITED, { path: file });
        }

        await settle();
      },
      /** Plays the user closing a file. */
      async closeFile(file: string, closedAt = Date.now()) {
        closed = [
          {
            id: String(nextClosedId++),
            path: file,
            closedAt
          },
          ...closed.filter(({ path }) => path !== file)
        ];
        await closedFilesChanged();
        await settle();
      },
      setRecentProjects(recent: RecentProject[]) {
        projects = recent;
      }
    }
  };
}
