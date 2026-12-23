import assert from "node:assert/strict";
import { test } from "node:test";

import { FixesMessageType } from "#src/protocol/areas/language/completion/fixes.js";
import { IntentionsMessageType } from "#src/protocol/areas/language/completion/intentions.js";
import { DiagnosticsMessageType } from "#src/protocol/areas/language/insight/diagnostics.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { diagnosticsFeature } from "./diagnostics.ts";
import { trackFixCommands } from "./fixes.ts";
import { intentionsFeature } from "./intentions.ts";

const DOCUMENT = {
  provider: "notes",
  path: "/a.md",
  languageId: "markdown",
  text: "see TODO-1",
  version: 1
};

test("a fix keeps its edits in any file and its selection, and its command becomes an id", () => {
  const toWire = trackFixCommands("test:a");
  const plain = {
    title: "Plain",
    edits: [
      {
        start: 0,
        end: 1,
        text: "x",
        path: "/b.md"
      }
    ],
    selection: {
      start: 2
    }
  };
  assert.deepEqual(toWire(plain), plain);
  const wired = toWire({
    title: "Run",
    command: () => undefined
  });
  assert.deepEqual(Object.keys(wired), ["title", "commandId"]);
});

test("a diagnostic's tags, related places and fixes reach the host, and runPlugin runs the chosen command with its file", async () => {
  const ran: string[] = [];
  const ide = await createFakeIde({
    features: [
      diagnosticsFeature({
        notes: {
          run: () => [
            {
              start: 4,
              end: 8,
              message: "old",
              tags: ["deprecated"],
              related: [
                {
                  path: "/b.md",
                  start: 0,
                  end: 3,
                  message: "declared here"
                }
              ],
              fixes: [
                {
                  title: "Rename everywhere",
                  edits: [
                    {
                      start: 4,
                      end: 8,
                      text: "DONE"
                    },
                    {
                      path: "/b.md",
                      start: 0,
                      end: 4,
                      text: "DONE"
                    }
                  ],
                  selection: {
                    start: 4,
                    end: 8
                  },
                  command({ path }) {
                    ran.push(path);
                  }
                }
              ]
            }
          ]
        }
      })
    ]
  });
  const [problem] = await ide.host.sendMessage(DiagnosticsMessageType.DIAGNOSE, DOCUMENT);
  assert.deepEqual(problem?.tags, ["deprecated"]);
  assert.equal(problem?.related?.[0]?.path, "/b.md");
  const [fix] = problem?.fixes ?? [];
  assert.equal(fix?.edits[1]?.path, "/b.md");
  assert.deepEqual(fix?.selection, {
    start: 4,
    end: 8
  });
  await ide.host.sendMessage(FixesMessageType.FIX_COMMAND, {
    commandId: fix?.commandId ?? "",
    path: "/a.md"
  });
  assert.deepEqual(ran, ["/a.md"]);
});

test("an intention may be a command alone, and one that does nothing drops the provider's answer", async () => {
  const ide = await createFakeIde({
    features: [
      intentionsFeature({
        notes: {
          run: () => [
            {
              title: "Ask",
              command: () => undefined
            }
          ]
        },
        idle: {
          run: () => [{ title: "Nothing" }]
        }
      })
    ]
  });
  const [ask] = await ide.host.sendMessage(IntentionsMessageType.INTENTIONS, {
    ...DOCUMENT,
    offset: 0
  });
  assert.equal(typeof ask?.commandId, "string");
  assert.deepEqual(ask?.edits, []);
  const idle = await ide.host.sendMessage(IntentionsMessageType.INTENTIONS, {
    ...DOCUMENT,
    provider: "idle",
    offset: 0
  });
  assert.deepEqual(idle, []);
});

test("the command of an intention on show still runs after the same file was asked about again", async () => {
  const ran: number[] = [];
  const ide = await createFakeIde({
    features: [
      intentionsFeature({
        notes: {
          run: ({ offset }) => [
            {
              title: "Ask",
              command() {
                ran.push(offset);
              }
            }
          ]
        }
      })
    ]
  });
  const [left] = await ide.host.sendMessage(IntentionsMessageType.INTENTIONS, {
    ...DOCUMENT,
    offset: 1
  });
  const [right] = await ide.host.sendMessage(IntentionsMessageType.INTENTIONS, {
    ...DOCUMENT,
    offset: 2
  });
  for (const shown of [left, right]) {
    await ide.host.sendMessage(FixesMessageType.FIX_COMMAND, {
      commandId: shown?.commandId ?? "",
      path: DOCUMENT.path
    });
  }

  assert.deepEqual(ran, [1, 2]);
});
