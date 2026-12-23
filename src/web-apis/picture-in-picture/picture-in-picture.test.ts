import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { createReleaseScope } from "#src/ide/session.js";
import { CapabilityUnavailableError } from "#src/messaging/capability-error.js";
import { Capability } from "#src/protocol/names/capability.js";
import { createFakeIde } from "#src/testing/fake-ide.js";
import { publicFolder } from "#src/testing/public-folder.js";

import { documentPictureInPicture } from "./document-picture-in-picture.ts";

test("the floating window loads an edited page again, and closes with the part that opened it", async () => {
  const folder = await publicFolder();
  const ide = await createFakeIde();
  const scope = createReleaseScope();
  await scope.run(() => documentPictureInPicture.requestWindow({ url: "page.html" }));
  await folder.edit();
  assert.equal(ide.loadedWindows.length, 2);

  scope.release();
  await delay(0);
  assert.equal(ide.closedWindows.length, 1);
  assert.equal(documentPictureInPicture.window, null);

  const pip = await documentPictureInPicture.requestWindow({ url: "page.html" });
  await ide.closeWindowByHand();
  assert.equal(pip.closed, true);
  await folder.remove();
});

test("a window that did not open rejects with the reason as it came, and leaves none open", async () => {
  const folder = await publicFolder();
  const ide = await createFakeIde();
  ide.failWindow(new CapabilityUnavailableError({ capability: Capability.BROWSER }));
  await assert.rejects(documentPictureInPicture.requestWindow({ url: "page.html" }), error => {
    assert(error instanceof CapabilityUnavailableError);
    assert.equal(error.capability, "browser");
    return true;
  });
  assert.equal(documentPictureInPicture.window, null);

  ide.failWindow(new Error("the page did not load"));
  await assert.rejects(documentPictureInPicture.requestWindow({ url: "page.html" }), {
    name: "MessagingError",
    message: /the page did not load/u
  });
  await folder.remove();
});
