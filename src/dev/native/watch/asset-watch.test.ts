import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

import { watchAssets } from "#src/dev/native/watch/asset-watch.js";
import { OpKind } from "#src/protocol/names/ops.js";
import type { Operation } from "#src/protocol/names/ops.js";
import type * as ImageAttributes from "#src/renderer/image-attributes.js";
import { redrawImages } from "#src/renderer/image-attributes.js";
import { createOpsHost } from "#src/renderer/ops-host.js";

const ATTEMPTS = 100;
const WAIT_MS = 20;

describe("assets of a development run", () => {
  const root = mkdtempSync(path.join(tmpdir(), "assets-"));
  const named: string[] = [];
  const assets = watchAssets({
    root,
    onChange: name => named.push(name)
  });
  after(() => {
    assets.close();
    rmSync(root, {
      recursive: true,
      force: true
    });
  });

  async function announced(name: string) {
    for (let attempt = 0; attempt < ATTEMPTS && !named.includes(name); attempt += 1) {
      await delay(WAIT_MS);
    }

    assert.ok(named.includes(name), `${name} was not announced`);
    named.length = 0;
  }

  it("names a file added, renamed or removed, also in a folder created later", async () => {
    const icons = path.join(root, "public", "icons");
    mkdirSync(icons, { recursive: true });
    await delay(WAIT_MS);
    writeFileSync(path.join(icons, "model-2.svg"), "<svg/>");
    await announced("model-2.svg");
    rmSync(path.join(icons, "model-2.svg"));
    await announced("model-2.svg");
  });

  /** A `prebuild` that clears `public/` and writes it again before any watcher has run. */
  function rewrite(file: string) {
    const icons = path.join(root, "public", "icons");
    rmSync(path.join(root, "public"), {
      recursive: true,
      force: true
    });
    mkdirSync(icons, { recursive: true });
    writeFileSync(path.join(icons, file), "<svg/>");
  }

  it("names a file of a folder removed and written again at once, and keeps watching it", async () => {
    rewrite("model-3.svg");
    await announced("model-3.svg");
    writeFileSync(path.join(root, "public", "icons", "model-4.svg"), "<svg/>");
    await announced("model-4.svg");
    rewrite("model-5.svg");
    await announced("model-5.svg");
  });

  it("sends the attributes that name a file again, and no other", () => {
    const sent: Operation[] = [];
    const host = createOpsHost({
      send: commit => sent.push(...commit.ops),
      schedule() {}
    });
    const icon = host.renderer.createElement("icon");
    host.renderer.setAttribute(icon, "iconSrc", "file:///work/public/icons/model-2.svg");
    host.renderer.setAttribute(icon, "text", "Model");
    host.flush();
    sent.length = 0;
    redrawImages("model-2.svg");
    host.flush();
    assert.deepEqual(
      sent.map(operation => [operation.op, "name" in operation ? operation.name : ""]),
      [
        [OpKind.UNSET, "iconSrc"],
        [OpKind.SET, "iconSrc"]
      ]
    );
  });

  it("redraws what a second copy of the renderer shows, as a linked framework's served modules are", async () => {
    const file = path.join(import.meta.dirname, "..", "..", "..", "renderer", "image-attributes");
    const extension = path.extname(import.meta.filename);
    const copy: typeof ImageAttributes = await import(`${pathToFileURL(file + extension).href}?hot=1`);
    const sent: Operation[] = [];
    copy
      .createImageAttributes(operation => sent.push(operation))
      .note({
        op: OpKind.SET,
        id: 1,
        name: "iconSrc",
        value: "file:///work/public/icons/model-6.svg"
      });
    redrawImages("model-6.svg");
    assert.equal(sent.length, 2);
  });
});
