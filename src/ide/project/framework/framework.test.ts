import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { EditorMessageType } from "#src/protocol/areas/editor/editor.js";
import { PropertiesMessageType } from "#src/protocol/areas/platform/properties.js";
import { NotificationsMessageType } from "#src/protocol/areas/ui/notifications.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { offerFrameworkSupport } from "./framework.ts";

test("a used framework is offered once, and not after the user answered", async () => {
  const basePath = await mkdtemp(path.join(tmpdir(), "framework-"));
  await writeFile(path.join(basePath, "package.json"), '{ "dependencies": { "acme": "1" } }');
  const { host, stop } = await createFakeIde();
  let answered: string | null = null;
  let offers = 0;
  host.onMessage(EditorMessageType.READ_PROJECT_INFO, () => ({
    name: "p",
    basePath
  }));
  host.onMessage(PropertiesMessageType.READ_PROPERTY, () => answered);
  host.onMessage(NotificationsMessageType.NOTIFY, () => {
    offers += 1;
  });
  const support = {
    name: "Acme",
    files: "package.json",
    isUsed: (text: string) => text.includes('"acme"'),
    configure() {}
  };

  assert.equal((await offerFrameworkSupport(support)).length, 1);
  answered = "never";
  await offerFrameworkSupport(support);
  assert.deepEqual(
    await offerFrameworkSupport({
      ...support,
      isUsed: () => false
    }),
    []
  );
  assert.equal(offers, 1);
  await stop();
  await rm(basePath, { recursive: true });
});
