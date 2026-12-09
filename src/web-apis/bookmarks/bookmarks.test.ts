import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { WatchTopic } from "#src/protocol/areas/web/data/bookmarks.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { bookmarks } from "./bookmarks.ts";
import { history } from "./browsing/history.ts";
import { sessions } from "./browsing/sessions.ts";
import { topSites } from "./browsing/top-sites.ts";
import { BookmarkMnemonic } from "./enums.ts";
import { fromFileUrl, toFileUrl } from "./file-urls.ts";

const FILE = path.join(tmpdir(), "my project", "main.ts").replaceAll("\\", "/");
const OTHER = path.join(tmpdir(), "other.svelte").replaceAll("\\", "/");

/** Lets the reads an event needs happen. */
async function until(isDone: () => boolean) {
  for (let iTry = 0; iTry < 200 && !isDone(); iTry++) {
    await delay(5);
  }
}

test("a file URL keeps its line, counted from 1", () => {
  const url = toFileUrl({
    file: FILE,
    line: 11
  });
  assert.match(url, /my%20project\/main\.ts#L12$/u);
  assert.deepEqual(fromFileUrl(url), {
    file: FILE,
    line: 11
  });
  assert.throws(() => fromFileUrl("https://example.com"), /not a file: URL/u);
  assert.throws(() => fromFileUrl(`${toFileUrl({ file: FILE })}#top`), /#L12/u);
});

test("bookmarks are created, found, changed, moved and removed", async () => {
  const ide = await createFakeIde();
  const events: string[] = [];
  bookmarks.onCreated.addListener((_, node) => events.push(`created ${node.title}`));
  bookmarks.onChanged.addListener((_, { title }) => events.push(`changed ${title}`));
  bookmarks.onRemoved.addListener((_, { node }) => events.push(`removed ${node.title}`));
  await until(() => ide.bookmarks.watched.has(WatchTopic.BOOKMARKS));

  const url = toFileUrl({
    file: FILE,
    line: 2
  });
  const added = await bookmarks.create({
    url,
    title: "Entry"
  });
  assert.equal(added.url, url);
  await until(() => events.length === 1);

  const folder = await bookmarks.create({ title: "Later" });
  await until(() => events.length === 2);
  await bookmarks.update(added.id, {
    title: "Start",
    mnemonic: BookmarkMnemonic.DIGIT_1
  });
  await until(() => events.length === 3);
  assert.deepEqual(
    (await bookmarks.search("start main")).map(({ mnemonic }) => mnemonic),
    [BookmarkMnemonic.DIGIT_1]
  );

  const moved = await bookmarks.move(added.id, { parentId: folder.id });
  assert.equal(moved.parentId, folder.id);
  assert.equal(moved.mnemonic, BookmarkMnemonic.DIGIT_1);
  await assert.rejects(bookmarks.remove(folder.id), /non-empty/u);
  await bookmarks.removeTree(folder.id);
  await until(() => events.includes("removed Later"));
  assert.deepEqual(events.slice(0, 3), ["created Bookmarks", "created Later", "changed Start"]);
  const [root] = await bookmarks.getTree();
  assert.deepEqual(
    root?.children?.map(({ title, children }) => [title, children?.length]),
    [["Bookmarks", 0]]
  );
  await assert.rejects(
    bookmarks.create({
      parentId: root?.children?.[0]?.id,
      title: "nested"
    }),
    /don't nest/u
  );
});

test("history lists the latest files first, forgets them and reports visits", async () => {
  const ide = await createFakeIde();
  const visits: string[] = [];
  history.onVisited.addListener(({ title }) => visits.push(title));
  await until(() => ide.bookmarks.watched.has(WatchTopic.VISITS));
  await ide.bookmarks.visit(FILE);
  await ide.bookmarks.visit(OTHER);
  assert.deepEqual(visits, ["main.ts", "other.svelte"]);
  const items = await history.search({ text: "" });
  assert.deepEqual(
    items.map(({ title }) => title),
    ["other.svelte", "main.ts"]
  );
  assert.equal((await history.search({ text: "SVELTE" })).length, 1);
  await history.deleteUrl({ url: toFileUrl({ file: OTHER }) });
  assert.equal((await history.search({ text: "" })).length, 1);
  await history.deleteAll();
  assert.deepEqual(await history.search({ text: "" }), []);
});

test("closed files are listed and restored, and recent projects are top sites", async () => {
  const ide = await createFakeIde();
  await ide.bookmarks.closeFile(FILE, 5000);
  await ide.bookmarks.closeFile(OTHER, 9000);
  const [latest] = await sessions.getRecentlyClosed({ maxResults: 1 });
  assert.equal(latest?.lastModified, 9);
  const restored = await sessions.restore();
  assert.equal(restored.tab.title, "other.svelte");
  await assert.rejects(sessions.restore("nope"), /Invalid session id/u);
  assert.equal((await sessions.getRecentlyClosed()).length, 1);

  ide.bookmarks.setRecentProjects([
    {
      path: FILE,
      name: "mine"
    }
  ]);
  assert.deepEqual(await topSites.get(), [
    {
      url: toFileUrl({ file: FILE }),
      title: "mine"
    }
  ]);
});
