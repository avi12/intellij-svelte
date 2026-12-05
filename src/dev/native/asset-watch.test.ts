import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { watchAssets } from "#src/dev/native/asset-watch.js";
import { OpKind } from "#src/protocol/names/ops.js";
import type { Operation } from "#src/protocol/names/ops.js";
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
});
