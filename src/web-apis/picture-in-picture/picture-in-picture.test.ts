import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { createReleaseScope } from "#src/ide/session.js";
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
