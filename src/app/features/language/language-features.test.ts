import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { z } from "zod";

import type { PluginFeature, PluginFeatureContext } from "#src/app/feature.js";
import type { Frame } from "#src/messaging/frame.js";
import { createIdeLink } from "#src/protocol/link.js";
import { MessageType } from "#src/protocol/names/message-type.js";
import { createOpsHost } from "#src/renderer/ops-host.js";
import { createFakeIde } from "#src/testing/fake-ide.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { completionFeature } from "./completion.ts";
import { diagnosticsFeature } from "./diagnostics.ts";
import { hoverFeature } from "./hover.ts";
import { inlaysFeature } from "./inlays.ts";
import { intentionsFeature } from "./intentions.ts";
import { createProviderRunner } from "./provider-runner.ts";
import { referencesFeature } from "./references.ts";

const DOCUMENT = {
  path: "/notes/a.md",
  languageId: "markdown",
  text: "say hello",
  version: 3
};
const PROVIDER = "notes";

function startFakeHost(features: readonly PluginFeature[]) {
  return createFakeIde({ features });
}

function silenceReports() {
  return mock.method(console, "error", () => {});
}

// Node writes its own warnings through console.error too; only the package's reports count.
function reportsOf(reports: ReturnType<typeof silenceReports>) {
  return reports.mock.calls
    .map(call => String(call.arguments[0]))
    .filter(message => message.startsWith("intellij-svelte: "));
}

test("diagnose runs the named provider with the document and returns its problems", async () => {
  const seen: unknown[] = [];
  const { host, stop } = await startFakeHost([
    diagnosticsFeature({
      [PROVIDER]: {
        run(document) {
          seen.push(document);
          return [
            {
              start: 0,
              end: 3,
              message: "Say less",
              severity: "weakWarning",
              fixes: [
                {
                  title: "Remove",
                  edits: [
                    {
                      start: 0,
                      end: 4,
                      text: ""
                    }
                  ]
                }
              ]
            },
            {
              start: 4,
              end: 9,
              message: "Plain"
            }
          ];
        }
      }
    })
  ]);
  const diagnostics = await host.sendMessage(MessageType.DIAGNOSE, {
    provider: PROVIDER,
    ...DOCUMENT
  });
  assert.deepEqual(seen, [DOCUMENT]);
  assert.equal(diagnostics.length, 2);
  assert.equal(diagnostics[0]?.fixes?.[0]?.title, "Remove");
  assert.equal(diagnostics[1]?.severity, undefined);
  stop();
});

test("inlays fills in the size, and references a target that is a whole file", async () => {
  const { host, stop } = await startFakeHost([
    inlaysFeature({
      [PROVIDER]: {
        run: async () => [
          {
            offset: 4,
            image: {
              svg: "<svg/>"
            },
            onClickOpen: {
              path: "/notes/b.md"
            }
          }
        ]
      }
    }),
    referencesFeature({
      [PROVIDER]: {
        run: () => [
          {
            start: 4,
            end: 9,
            target: {
              path: "/notes/hello.md"
            }
          }
        ]
      }
    })
  ]);
  const request = {
    provider: PROVIDER,
    ...DOCUMENT
  };
  assert.deepEqual(await host.sendMessage(MessageType.INLAYS, request), [
    {
      offset: 4,
      image: {
        svg: "<svg/>"
      },
      width: 16,
      height: 16,
      onClickOpen: {
        path: "/notes/b.md",
        line: 0
      }
    }
  ]);
  assert.deepEqual(await host.sendMessage(MessageType.REFERENCES, request), [
    {
      start: 4,
      end: 9,
      target: {
        path: "/notes/hello.md",
        start: 0,
        end: 0
      },
      canRename: false
    }
  ]);
  stop();
});

test("complete replaces the word that ends at the caret with the label, unless the item says otherwise", async () => {
  const { host, stop } = await startFakeHost([
    completionFeature({
      [PROVIDER]: {
        run: ({ offset }) => [
          { label: "help" },
          {
            label: "hello()",
            insertText: "hello",
            replaceStart: 0,
            replaceEnd: offset + 2,
            detail: "greeting",
            documentation: "<b>hi</b>"
          }
        ]
      }
    })
  ]);
  const { items } = await host.sendMessage(MessageType.COMPLETE, {
    provider: PROVIDER,
    ...DOCUMENT,
    offset: 7
  });
  assert.deepEqual(items, [
    {
      label: "help",
      insertText: "help",
      replaceStart: 4,
      replaceEnd: 7
    },
    {
      label: "hello()",
      insertText: "hello",
      replaceStart: 0,
      replaceEnd: 9,
      detail: "greeting",
      documentation: "<b>hi</b>"
    }
  ]);
  stop();
});

test("complete sends each picture once: equal inline images share an id, and ids a provider chose are kept", async () => {
  const folder = { svg: '<svg id="folder"/>' };
  const file = { svg: '<svg id="file"/>' };
  const { host, stop } = await startFakeHost([
    completionFeature({
      [PROVIDER]: {
        run: () => ({
          images: {
            chosen: file
          },
          items: [
            {
              label: "a",
              image: folder
            },
            {
              label: "b",
              image: folder
            },
            {
              label: "c",
              image: file
            },
            {
              label: "d",
              imageId: "chosen"
            },
            { label: "e" }
          ]
        })
      }
    })
  ]);
  const { items, images } = await host.sendMessage(MessageType.COMPLETE, {
    provider: PROVIDER,
    ...DOCUMENT,
    offset: 7
  });
  assert.deepEqual(
    items.map(({ label, imageId }) => [label, imageId]),
    [
      ["a", "image-0"],
      ["b", "image-0"],
      ["c", "chosen"],
      ["d", "chosen"],
      ["e", undefined]
    ]
  );
  assert.deepEqual(images, {
    chosen: file,
    "image-0": folder
  });
  assert.ok(items.every(item => !("image" in item)));
  stop();
});

test("hover returns the provider's documentation, and null when it has none", async () => {
  const { host, stop } = await startFakeHost([
    hoverFeature({
      [PROVIDER]: {
        run: ({ offset }) =>
          offset < 4
            ? undefined
            : {
                start: 4,
                end: 9,
                html: "<b>hello</b>"
              }
      }
    })
  ]);
  const request = {
    provider: PROVIDER,
    ...DOCUMENT
  };
  assert.equal(
    await host.sendMessage(MessageType.HOVER, {
      ...request,
      offset: 1
    }),
    null
  );
  assert.deepEqual(
    await host.sendMessage(MessageType.HOVER, {
      ...request,
      offset: 5
    }),
    {
      start: 4,
      end: 9,
      html: "<b>hello</b>"
    }
  );
  stop();
});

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
      await host.sendMessage(MessageType.DIAGNOSE, {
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

test("a feature detaches its handler, so a run that follows an edit replaces the providers", async () => {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  const context: PluginFeatureContext = {
    link: createIdeLink({ transport: pluginEnd }),
    host: createOpsHost({ send() {} }),
    connected: Promise.resolve(undefined),
    surfaces: new Map()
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
  const hover = await host.sendMessage(MessageType.HOVER, {
    provider: PROVIDER,
    ...DOCUMENT,
    offset: 1
  });
  assert.equal(hover?.html, "second");
});

test("intentions return the provider's actions for the caret, and nothing when it has none", async () => {
  const { host, stop } = await startFakeHost([
    intentionsFeature({
      [PROVIDER]: {
        run: ({ offset }) =>
          offset === 0
            ? undefined
            : [
                {
                  title: "Shout",
                  edits: [
                    {
                      start: 4,
                      end: 9,
                      text: "HELLO"
                    }
                  ]
                }
              ]
      }
    })
  ]);
  const request = {
    provider: PROVIDER,
    ...DOCUMENT
  };
  assert.deepEqual(
    await host.sendMessage(MessageType.INTENTIONS, {
      ...request,
      offset: 0
    }),
    []
  );
  assert.deepEqual(
    await host.sendMessage(MessageType.INTENTIONS, {
      ...request,
      offset: 5
    }),
    [
      {
        title: "Shout",
        edits: [
          {
            start: 4,
            end: 9,
            text: "HELLO"
          }
        ]
      }
    ]
  );
  stop();
});
