import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { IdeNotConnectedError } from "#src/ide/connection.js";
import Note from "#src/ide/fixtures/Note.svelte";
import { embedSurfaceId, isEmbedSurface } from "#src/protocol/areas/editor/embeds.js";
import { EmbedsMessageType } from "#src/protocol/areas/editor/embeds.js";
import { RenderingMessageType } from "#src/protocol/areas/ui/rendering.js";
import { NO_ROOT, OpKind } from "#src/protocol/names/ops.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { mountEmbed } from "./embeds.ts";
import { countHotTeardown } from "./left-behind.ts";

const PATH = "C:/project/notes.txt";
const FIRST_EMBED_ID = 40;

interface Placed {
  path: string;
  afterLine: number;
  surface: string;
}

/** A host that places every embed and opens its surface, as the real one does, before it answers. */
async function startEmbeddingHost() {
  const { host, commits, stop } = await createFakeIde({ onError() {} });
  const placed: Placed[] = [];
  const disposed: number[] = [];
  host.onMessage(EmbedsMessageType.EMBED_SURFACE, ({ data }) => {
    placed.push(data);
    void host.sendMessage(RenderingMessageType.SURFACE_OPENED, { surface: data.surface });
    return { embedId: FIRST_EMBED_ID + placed.length };
  });
  host.onMessage(EmbedsMessageType.DISPOSE_EMBED, ({ data: { embedId } }) => {
    disposed.push(embedId);
    const surface = placed[embedId - FIRST_EMBED_ID - 1]?.surface;
    if (surface) {
      void host.sendMessage(RenderingMessageType.SURFACE_CLOSED, { surface });
    }
  });
  return {
    commits,
    placed,
    disposed,
    close: (surface: string) => host.sendMessage(RenderingMessageType.SURFACE_CLOSED, { surface }),
    stop
  };
}

function mountNote(text: string) {
  return mountEmbed({
    component: Note,
    props: {
      text
    },
    path: PATH,
    afterLine: 7
  });
}

test("an embed's surface is its own, and told apart from a tool window's", () => {
  assert.ok(isEmbedSurface(embedSurfaceId(3)));
  assert.notEqual(embedSurfaceId(3), embedSurfaceId(4));
  assert.ok(!isEmbedSurface("Todo"));
});

test("an embed is placed under its line and drawn with its props as its surface's content", async () => {
  const { commits, placed, stop } = await startEmbeddingHost();
  await mountNote("Step one");
  await delay(0);
  const [{ path, afterLine, surface } = { surface: "" }] = placed;
  assert.equal(path, PATH);
  assert.equal(afterLine, 7);
  assert.ok(isEmbedSurface(surface));
  const drawn = commits.find(commit => commit.root?.surface === surface);
  assert.ok(drawn && drawn.root?.id !== NO_ROOT);
  assert.ok(
    commits
      .flatMap(commit => commit.ops)
      .some(operation => operation.op === OpKind.SET && operation.name === "text" && operation.value === "Step one")
  );
  stop();
});

test("disposing removes the embed once, and its component is unmounted when the host closes the surface", async () => {
  const { commits, disposed, stop } = await startEmbeddingHost();
  const embed = await mountNote("Step one");
  await delay(0);
  await embed.dispose();
  await embed.dispose();
  await delay(0);
  assert.deepEqual(disposed, [FIRST_EMBED_ID + 1]);
  assert.ok(commits.flatMap(commit => commit.ops).some(operation => operation.op === OpKind.DISPOSE));
  stop();
  await delay(0);
  assert.deepEqual(disposed, [FIRST_EMBED_ID + 1]);
});

test("an embed the IDE closes says so once, and one the plugin disposes does not", async () => {
  const { placed, disposed, close, stop } = await startEmbeddingHost();
  let closes = 0;
  function mountWatched() {
    return mountEmbed({
      component: Note,
      props: {
        text: "Step"
      },
      path: PATH,
      afterLine: 7,
      onDispose: () => (closes += 1)
    });
  }

  const closed = await mountWatched();
  await delay(0);
  await close(placed[0]?.surface ?? "");
  await closed.dispose();
  await assert.rejects(closed.moveTo({ afterLine: 1 }));
  const own = await mountWatched();
  await own.dispose();
  await delay(0);
  assert.equal(closes, 1);
  assert.deepEqual(disposed, [FIRST_EMBED_ID + 2]);
  stop();
});

test("embeds still shown when the plugin stops are removed", async () => {
  const { disposed, stop } = await startEmbeddingHost();
  await mountNote("Step one");
  await mountNote("Step two");
  stop();
  await delay(0);
  assert.deepEqual(disposed, [FIRST_EMBED_ID + 2, FIRST_EMBED_ID + 1]);
});

test("a file the host cannot embed in rejects, and nothing is left registered", async () => {
  const { host, stop } = await createFakeIde({ onError() {} });
  const opened: string[] = [];
  host.onMessage(EmbedsMessageType.EMBED_SURFACE, ({ data: { surface } }) => {
    opened.push(surface);
    throw new Error("the file is not open in an editor");
  });
  await assert.rejects(mountNote("Step one"), /not open/u);
  const [surface = ""] = opened;
  await assert.rejects(host.sendMessage(RenderingMessageType.SURFACE_OPENED, { surface }), /no component/u);
  stop();
});

test("mounting an embed outside a running plugin throws", async () => {
  await assert.rejects(mountNote("Step one"), IdeNotConnectedError);
});

test("update changes the props of the mounted component in place, without placing a new embed", async () => {
  const { commits, placed, stop } = await startEmbeddingHost();
  const embed = await mountNote("Step one");
  await delay(0);
  embed.update({ text: "Step two" });
  await delay(0);
  assert.equal(placed.length, 1);
  assert.ok(
    commits
      .flatMap(commit => commit.ops)
      .some(operation => operation.op === OpKind.SET && operation.name === "text" && operation.value === "Step two")
  );
  stop();
});

test("moveTo sends the embed's id and the new place, without placing or disposing anything", async () => {
  const { host, stop } = await createFakeIde({ onError() {} });
  const moved: unknown[] = [];
  const placed: unknown[] = [];
  host.onMessage(EmbedsMessageType.EMBED_SURFACE, ({ data }) => {
    placed.push(data);
    void host.sendMessage(RenderingMessageType.SURFACE_OPENED, { surface: data.surface });
    return { embedId: FIRST_EMBED_ID };
  });
  host.onMessage(EmbedsMessageType.MOVE_EMBED, ({ data }) => {
    moved.push(data);
  });
  const embed = await mountNote("Step one");
  await embed.moveTo({
    afterLine: 12
  });
  await embed.moveTo({
    path: "C:/project/other.txt",
    afterLine: 3
  });
  assert.equal(placed.length, 1);
  assert.deepEqual(moved, [
    {
      embedId: FIRST_EMBED_ID,
      afterLine: 12
    },
    {
      embedId: FIRST_EMBED_ID,
      path: "C:/project/other.txt",
      afterLine: 3
    }
  ]);
  stop();
});

test("moving a disposed embed rejects with the fix", async () => {
  const { stop } = await startEmbeddingHost();
  const embed = await mountNote("Step one");
  await embed.dispose();
  const moving = embed.moveTo({
    afterLine: 1
  });
  await assert.rejects(moving, /mountEmbed/u);
  stop();
});

function mountCard(afterLine: number) {
  return mountEmbed({
    component: Note,
    props: {
      text: "Step"
    },
    path: PATH,
    afterLine,
    isSticky: true
  });
}

test("a sticky card mounted again after a hot update removes the one the old code left behind", async () => {
  const { disposed, placed, stop } = await startEmbeddingHost();
  const old = await mountCard(7);
  countHotTeardown();
  const next = await mountCard(12);
  assert.deepEqual(disposed, [FIRST_EMBED_ID + 1]);
  // Old code that is still running neither fails, which would have it mount another, nor moves anything
  await old.moveTo({ afterLine: 3 });
  await old.dispose();
  assert.deepEqual(disposed, [FIRST_EMBED_ID + 1]);
  assert.equal(placed.length, 2);
  await next.dispose();
  stop();
});

test("two sticky cards of one run of the code both stay", async () => {
  const { disposed, stop } = await startEmbeddingHost();
  countHotTeardown();
  await mountCard(7);
  await mountCard(12);
  assert.deepEqual(disposed, []);
  stop();
});
