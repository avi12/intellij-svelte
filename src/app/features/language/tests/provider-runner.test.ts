import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import { diagnosticsFeature } from "#src/app/features/language/diagnostics.js";
import { hoverFeature } from "#src/app/features/language/hover.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import { allIndexKeys } from "#src/ide/project/framework/indexes.js";
import { CapabilityUnavailableError } from "#src/messaging/capability-error.js";
import type { Frame } from "#src/messaging/frame.js";
import { DiagnosticsMessageType } from "#src/protocol/areas/language/insight/diagnostics.js";
import { HoverMessageType } from "#src/protocol/areas/language/insight/hover.js";
import { IndexesMessageType } from "#src/protocol/areas/navigation/indexes.js";
import { createIdeLink } from "#src/protocol/link.js";
import { createOpsHost } from "#src/renderer/ops-host.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { DOCUMENT, PROVIDER, startFakeHost } from "./fixtures.ts";

function silenceReports() {
  return mock.method(console, "error", () => {});
}

// Node writes its own warnings through console.error too; only the package's reports count.
function reportsOf(reports: ReturnType<typeof silenceReports>) {
  return reports.mock.calls
    .map(call => String(call.arguments[0]))
    .filter(message => message.startsWith("intellij-svelte: "));
}

test("a provider that throws or returns the wrong shape answers empty and is reported once", async () => {
  const reports = silenceReports();
  const { host, stop } = await startFakeHost([
    diagnosticsFeature({
      throws: {
        run() {
          throw new Error("boom");
        }
      },
      // The build's types reject this; a provider written in JavaScript can still do it.
      malformed: {
        run: () => JSON.parse('[{ "start": 0, "end": "three", "message": "" }]')
      }
    })
  ]);
  for (const provider of ["throws", "throws", "malformed", "malformed", "missing"]) {
    assert.deepEqual(
      await host.sendMessage(DiagnosticsMessageType.DIAGNOSE, {
        provider,
        ...DOCUMENT
      }),
      [],
      provider
    );
  }

  const messages = reportsOf(reports);
  assert.equal(messages.length, 3);
  assert.match(messages[0] ?? "", /diagnostics provider "throws" failed: Error: boom/u);
  assert.match(messages[1] ?? "", /diagnostics provider "malformed" returned something/u);
  assert.match(messages[2] ?? "", /"missing" is not part of the running plugin/u);
  reports.mock.restore();
  stop();
});

test("a provider that takes too long is given up on, reported once, and the fallback is answered", async () => {
  const reports = silenceReports();
  const answer = createProviderRunner({
    kind: "hover",
    providers: {
      async slow() {
        await delay(50);
        return "late";
      }
    },
    timeoutMs: 5
  });
  function ask() {
    return answer({
      provider: "slow",
      schema: z.string(),
      fallback: "fallback",
      call: run => run()
    });
  }

  assert.equal(await ask(), "fallback");
  assert.equal(await ask(), "fallback");
  assert.deepEqual(reportsOf(reports), ['intellij-svelte: the hover provider "slow" did not answer within 5 ms']);
  reports.mock.restore();
});

test("a provider that reads an index the project does not have answers nothing, at once, and is no fault", async () => {
  const reports = silenceReports();
  const limits: (number | null)[] = [];
  const ide = await startFakeHost([
    diagnosticsFeature({
      [PROVIDER]: {
        run: async () =>
          (await allIndexKeys("headings")).map(message => ({
            start: 0,
            end: 1,
            message
          }))
      }
    })
  ]);
  let isIndexed = false;
  ide.answer(IndexesMessageType.ALL_INDEX_KEYS, ({ data: { timeoutMs } }) => {
    limits.push(timeoutMs);

    if (!isIndexed) {
      throw new CapabilityUnavailableError({ capability: "index" });
    }

    return ["Setup"];
  });
  async function diagnose() {
    const found = await ide.host.sendMessage(DiagnosticsMessageType.DIAGNOSE, {
      provider: PROVIDER,
      ...DOCUMENT
    });
    return found.map(({ message }) => message);
  }

  assert.deepEqual(await diagnose(), []);
  isIndexed = true;
  assert.deepEqual(await diagnose(), ["Setup"]);
  assert.deepEqual(limits, [0, 0]);
  assert.deepEqual(reportsOf(reports), []);
  reports.mock.restore();
  await ide.stop();
});

test("a feature detaches its handler, so a run that follows an edit replaces the providers", async () => {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  const context: PluginFeatureContext = {
    link: createIdeLink({ transport: pluginEnd }),
    host: createOpsHost({ send() {} }),
    connected: Promise.resolve(undefined),
    surfaces: new Map(),
    actions: new Map(),
    surfaceResolvers: new Set()
  };
  function attach(html: string) {
    return hoverFeature({
      [PROVIDER]: {
        run: () => ({
          start: 0,
          end: 3,
          html
        })
      }
    })(context);
  }

  const detach = attach("first");
  assert.throws(() => attach("duplicate"), /already has a handler/u);
  detach();
  attach("second");
  const hover = await host.sendMessage(HoverMessageType.HOVER, {
    provider: PROVIDER,
    ...DOCUMENT,
    offset: 1
  });
  assert.equal(hover?.html, "second");
});
