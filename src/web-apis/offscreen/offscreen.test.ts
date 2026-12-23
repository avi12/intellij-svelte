import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { createReleaseScope } from "#src/ide/session.js";
import { CapabilityUnavailableError } from "#src/messaging/capability-error.js";
import { Capability } from "#src/protocol/names/capability.js";
import { createFakeIde } from "#src/testing/fake-ide.js";
import { publicFolder } from "#src/testing/public-folder.js";
import { runtime } from "#src/web-apis/runtime/runtime.js";

import { OffscreenReason } from "./enums.ts";
import { offscreen } from "./offscreen.ts";

const DOCUMENT = {
  url: "page.html",
  reasons: [OffscreenReason.TESTING],
  justification: "test"
};

test("an offscreen document is single, answers messages, and loads again after an edit of its page", async () => {
  const folder = await publicFolder();
  const ide = await createFakeIde();
  await offscreen.createDocument(DOCUMENT);
  await assert.rejects(offscreen.createDocument(DOCUMENT), /single offscreen/u);

  const answer = runtime.sendMessage<number>({ add: 1 });
  await delay(0);
  const [asked] = ide.postedToDocument;
  assert.ok(typeof asked === "object" && asked !== null && "id" in asked && typeof asked.id === "string");
  await ide.sendFromDocument({
    id: asked.id,
    response: 2
  });
  assert.equal(await answer, 2);

  await folder.edit();
  assert.equal(ide.loadedDocuments.length, 2);

  await offscreen.closeDocument();
  assert.equal(await offscreen.hasDocument(), false);
  await assert.rejects(runtime.sendMessage("late"), /Receiving end does not exist/u);
  await folder.remove();
});

test("a replaced part of the plugin closes its document, so the new code opens it again", async () => {
  const folder = await publicFolder();
  const ide = await createFakeIde();
  const scope = createReleaseScope();
  await scope.run(() => offscreen.createDocument(DOCUMENT));
  scope.release();
  await delay(0);
  assert.equal(ide.closedDocuments.length, 1);

  await offscreen.createDocument(DOCUMENT);
  await offscreen.closeDocument();
  await folder.remove();
});

test("a document that did not open rejects with the reason as it came, and leaves none open", async () => {
  const folder = await publicFolder();
  const ide = await createFakeIde();
  ide.failDocument(new CapabilityUnavailableError({ capability: Capability.BROWSER }));
  await assert.rejects(offscreen.createDocument(DOCUMENT), error => {
    assert(error instanceof CapabilityUnavailableError);
    assert.equal(error.capability, "browser");
    return true;
  });
  assert.equal(await offscreen.hasDocument(), false);

  ide.failDocument(new Error("the page did not load"));
  await assert.rejects(offscreen.createDocument(DOCUMENT), {
    name: "MessagingError",
    message: /the page did not load/u
  });
  await folder.remove();
});
