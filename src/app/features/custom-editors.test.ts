import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import DocumentView from "#src/app/fixtures/DocumentView.svelte";
import { runPlugin } from "#src/app/run-plugin.js";
import type { Frame } from "#src/messaging/frame.js";
import { CustomEditorsMessageType } from "#src/protocol/areas/editor/custom-editors.js";
import { DocumentsMessageType } from "#src/protocol/areas/editor/documents.js";
import { SessionMessageType } from "#src/protocol/areas/platform/session.js";
import { RenderingMessageType } from "#src/protocol/areas/ui/rendering.js";
import { createIdeLink } from "#src/protocol/link.js";
import { PROTOCOL_VERSION } from "#src/protocol/names/message-type.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { customEditorsFeature } from "./custom-editors.ts";

const SURFACE = "editor:view:1";

test("a tab shows its file's document, follows its changes and a rename, and stops when closed", async () => {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  const commits: string[] = [];
  const reads: string[] = [];
  let text = "one";
  let version = 1;
  host.onMessage(SessionMessageType.HELLO, () => ({ version: PROTOCOL_VERSION }));
  host.onMessage(RenderingMessageType.COMMIT, ({ data }) => {
    commits.push(JSON.stringify(data.ops));
  });
  host.onMessage(DocumentsMessageType.WATCH_DOCUMENTS, () => {});
  host.onMessage(DocumentsMessageType.READ_DOCUMENT, ({ data: { path } }) => {
    reads.push(path);
    return {
      text,
      version,
      languageId: "TEXT"
    };
  });
  const stop = await runPlugin({
    features: [customEditorsFeature({ view: DocumentView })],
    transport: pluginEnd,
    onClosed() {}
  });

  function hasShown(shown: string) {
    return commits.some(commit => commit.includes(shown));
  }

  await host.sendMessage(CustomEditorsMessageType.CUSTOM_EDITOR_FILE, {
    surface: SURFACE,
    path: "/a.txt"
  });
  await host.sendMessage(RenderingMessageType.SURFACE_OPENED, { surface: SURFACE });
  await delay(10);
  assert.ok(hasShown("one"));

  text = "two";
  version = 2;
  await host.sendMessage(DocumentsMessageType.DOCUMENT_CHANGED, {
    path: "/a.txt",
    version
  });
  await delay(10);
  assert.ok(hasShown("two"));

  await host.sendMessage(CustomEditorsMessageType.CUSTOM_EDITOR_FILE, {
    surface: SURFACE,
    path: "/b.txt"
  });
  await delay(10);
  assert.ok(hasShown("/b.txt"));

  await host.sendMessage(RenderingMessageType.SURFACE_CLOSED, { surface: SURFACE });
  const before = reads.length;
  await host
    .sendMessage(DocumentsMessageType.DOCUMENT_CHANGED, {
      path: "/b.txt",
      version: 3
    })
    .catch(() => {});
  await delay(10);
  assert.equal(reads.length, before);
  stop();
});
