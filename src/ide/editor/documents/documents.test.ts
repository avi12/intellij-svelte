import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import type { ApplyEdits, DocumentChange, ScrollTarget } from "#src/protocol/areas/editor/documents.js";
import { DocumentsMessageType } from "#src/protocol/areas/editor/documents.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { applyEdits, onDocumentChanged, onEditorClosed, readDocument, scrollTo } from "./documents.ts";

const PATH = "C:/project/notes.txt";

test("a document is read by path, and a file with no text is null", async () => {
  const { host, stop } = await createFakeIde();
  host.onMessage(DocumentsMessageType.READ_DOCUMENT, ({ data: { path } }) =>
    path === PATH
      ? {
          text: "hello",
          version: 3,
          languageId: "TEXT"
        }
      : null
  );
  assert.deepEqual(await readDocument(PATH), {
    text: "hello",
    version: 3,
    languageId: "TEXT"
  });
  assert.equal(await readDocument("C:/project/image.png"), null);
  stop();
});

test("edits travel whole, and the new version comes back", async () => {
  const { host, stop } = await createFakeIde();
  const applied: ApplyEdits[] = [];
  host.onMessage(DocumentsMessageType.APPLY_EDITS, ({ data }) => {
    applied.push(data);
    return { version: 4 };
  });
  const edits: ApplyEdits = {
    path: PATH,
    edits: [
      {
        start: 0,
        end: 5,
        text: "bye"
      }
    ],
    commandName: "Rename",
    version: 3
  };
  assert.deepEqual(await applyEdits(edits), { version: 4 });
  assert.deepEqual(applied, [edits]);
  stop();
});

test("the host's refusal of a stale version rejects the call", async () => {
  const { host, stop } = await createFakeIde({ onError() {} });
  host.onMessage(DocumentsMessageType.APPLY_EDITS, () => {
    throw new Error("version 3 is stale");
  });
  await assert.rejects(
    applyEdits({
      path: PATH,
      edits: [],
      commandName: "Rename",
      version: 3
    }),
    /stale/u
  );
  stop();
});

test("an edit that ends before it starts never reaches the host's handler", async () => {
  const { host, stop } = await createFakeIde();
  let calls = 0;
  host.onMessage(DocumentsMessageType.APPLY_EDITS, () => {
    calls += 1;
    return { version: 1 };
  });
  await assert.rejects(
    applyEdits({
      path: PATH,
      edits: [
        {
          start: 4,
          end: 2,
          text: ""
        }
      ],
      commandName: "Broken"
    })
  );
  assert.equal(calls, 0);
  stop();
});

test("a place to scroll to travels as given", async () => {
  const { host, stop } = await createFakeIde();
  const targets: ScrollTarget[] = [];
  host.onMessage(DocumentsMessageType.SCROLL_TO, ({ data }) => {
    targets.push(data);
  });
  await scrollTo({
    path: PATH,
    line: 12
  });
  assert.deepEqual(targets, [
    {
      path: PATH,
      line: 12
    }
  ]);
  stop();
});

test("the host watches while anything listens, and stops with the last listener", async () => {
  const { host, stop } = await createFakeIde();
  const watching: boolean[] = [];
  host.onMessage(DocumentsMessageType.WATCH_DOCUMENTS, ({ data: { isWatching } }) => {
    watching.push(isWatching);
  });
  const changes: DocumentChange[] = [];
  const closed: string[] = [];
  const stopChanges = onDocumentChanged(change => changes.push(change));
  const stopClosed = onEditorClosed(({ path }) => closed.push(path));
  await delay(0);
  assert.deepEqual(watching, [true]);

  const change = {
    path: PATH,
    version: 5
  };
  await host.sendMessage(DocumentsMessageType.DOCUMENT_CHANGED, change);
  await host.sendMessage(DocumentsMessageType.EDITOR_CLOSED, { path: PATH });
  assert.deepEqual(changes, [change]);
  assert.deepEqual(closed, [PATH]);

  stopChanges();
  await delay(0);
  assert.deepEqual(watching, [true]);
  stopClosed();
  stopClosed();
  await delay(0);
  assert.deepEqual(watching, [true, false]);
  stop();
});

test("a plugin that stops while listening tells the host to stop watching", async () => {
  const { host, stop } = await createFakeIde();
  const watching: boolean[] = [];
  host.onMessage(DocumentsMessageType.WATCH_DOCUMENTS, ({ data: { isWatching } }) => {
    watching.push(isWatching);
  });
  onDocumentChanged(() => {});
  stop();
  await delay(0);
  assert.deepEqual(watching, [true, false]);
});
