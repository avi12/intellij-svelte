import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { inlaysFeature } from "#src/app/features/language/markers/inlays.js";
import { DOCUMENT, PROVIDER, startFakeHost } from "#src/app/features/language/tests/fixtures.js";
import { readIconSource } from "#src/ide/ui/icon-source.js";
import { installAddon } from "#src/native-addon/current.js";
import { parseAddonExports } from "#src/native-addon/exports.js";
import { DocumentsMessageType } from "#src/protocol/areas/editor/documents.js";
import { ProvidersMessageType } from "#src/protocol/areas/language/document/providers.js";
import { InlaysMessageType } from "#src/protocol/areas/language/insight/inlays.js";

const folder = mkdtempSync(join(tmpdir(), "provider-media-"));
after(() =>
  rmSync(folder, {
    recursive: true,
    force: true
  })
);

const WAIT_MS = 3000;
const POLL_MS = 20;

async function until(condition: () => boolean) {
  for (let waited = 0; waited < WAIT_MS && !condition(); waited += POLL_MS) {
    await delay(POLL_MS);
  }
}

test("a picture file an inlay provider reads is watched: a rewrite of it has the host ask for the inlays once", async () => {
  installAddon(
    parseAddonExports({
      file: "fake",
      exports: {
        addonVersion: () => "test",
        cssRegistry: () => "",
        declarationProblem: () => null,
        declarationWarning: () => null,
        checkStylesheet: () => null,
        matchMedia: () => null,
        StyleEngine: class {}
      }
    })
  );
  const file = join(folder, "badge.svg");
  writeFileSync(file, "<svg/>");
  const { host, messages, answer, stop } = await startFakeHost([
    inlaysFeature({
      [PROVIDER]: {
        run: () => [
          {
            offset: 1,
            image: {
              svg: JSON.stringify(readIconSource(file))
            }
          }
        ]
      }
    })
  ]);
  answer(ProvidersMessageType.REFRESH_PROVIDERS, () => {});
  answer(DocumentsMessageType.WATCH_DOCUMENTS, () => {});
  await host.sendMessage(InlaysMessageType.INLAYS, {
    provider: PROVIDER,
    ...DOCUMENT
  });
  function refreshes() {
    return messages.filter(({ type }) => type === ProvidersMessageType.REFRESH_PROVIDERS);
  }
  assert.equal(refreshes().length, 0);
  writeFileSync(file, '<svg xmlns="http://www.w3.org/2000/svg" width="9"/>');
  await until(() => refreshes().length > 0);
  await delay(400);
  assert.deepEqual(
    refreshes().map(({ data }) => data),
    [
      {
        kind: "inlays",
        provider: PROVIDER
      }
    ]
  );
  await stop();
});
