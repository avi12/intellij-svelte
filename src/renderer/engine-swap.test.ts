import assert from "node:assert/strict";
import { appendFileSync, copyFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { registerStylesheet } from "#src/css/stylesheet/registry.js";
import { WORKSPACE } from "#src/dev/native/processes/binary.js";
import { watchAddonBuild } from "#src/native-addon/building/dev-watch.js";
import { installAddon } from "#src/native-addon/current.js";
import { RUNTIME_ADDON } from "#src/native-addon/load.js";
import { cargoArtifactName } from "#src/native-addon/platform.js";
import { OpKind } from "#src/protocol/names/ops.js";
import type { Commit } from "#src/protocol/names/ops.js";
import { WireKey } from "#src/protocol/names/wire-keys.js";
import { createOpsHost } from "#src/renderer/ops-host.js";

// A rebuilt addon starts with nothing: the styler teaches it the tree, the sizes and the states again.
test("a swapped addon restyles the tree it was taught again", () => {
  // Windows locks a loaded library until the process ends, so the copies are left to the system
  const folder = mkdtempSync(path.join(tmpdir(), "engine-swap-"));
  const artifact = path.join(folder, cargoArtifactName());
  copyFileSync(path.join(WORKSPACE, "target", "release", cargoArtifactName()), artifact);
  const addonWatch = watchAddonBuild({
    artifact,
    kind: RUNTIME_ADDON,
    install: installAddon,
    cacheDir: path.join(folder, "cache")
  });

  registerStylesheet({
    file: "swap.css",
    css: ".box { container-type: inline-size; gap: 1px } @container (width >= 400px) { .item { padding: 9px } }"
  });
  const commits: Commit[] = [];
  const queue: (() => void)[] = [];
  const host = createOpsHost({
    send: commit => commits.push(commit),
    schedule: flush => queue.push(flush)
  });
  const { renderer } = host;
  const fragment = renderer.createFragment();
  host.bindSurface({
    fragment,
    surface: "tool"
  });
  const box = renderer.createElement("panel");
  box.setAttribute("class", "box");
  const item = renderer.createElement("label");
  item.setAttribute("class", "item");
  renderer.insert(box, item, null);
  renderer.insert(fragment, box, null);

  function settle() {
    while (queue.length > 0) {
      queue.shift()?.();
    }
  }

  function lastStyle(id: number) {
    return commits
      .flatMap(commit => commit.ops)
      .filter(
        operation => "id" in operation && operation.id === id && "name" in operation && operation.name === "style"
      )
      .at(-1);
  }

  settle();
  host.dispatch({
    id: box.native,
    name: "resize",
    payload: {
      width: 500,
      height: 80
    }
  });
  settle();
  const styled = lastStyle(item.native);
  assert.equal(styled?.op, OpKind.SET);

  // Bytes after the library's end change its hash and nothing else
  appendFileSync(artifact, "rebuilt");
  assert.equal(addonWatch.check(), true);
  settle();
  assert.deepEqual(lastStyle(item.native), styled, "the size was replayed, so the container rule still holds");

  box.setAttribute("style", "gap: 3px");
  settle();
  const after = lastStyle(box.native);
  assert.ok(after?.op === OpKind.SET);
  assert.match(JSON.stringify(after.value), new RegExp(`"${WireKey.ROW_GAP}":3`, "u"));
  addonWatch.close();
});
