import assert from "node:assert/strict";
import { test } from "node:test";

import Counter from "#src/app/fixtures/Counter.svelte";
import { readThemeColors } from "#src/ide/project/workspace/workspace.js";
import { FixScope } from "#src/protocol/areas/language/insight/diagnostics.js";
import { SecretsMessageType } from "#src/protocol/areas/platform/secrets.js";
import { SessionMessageType } from "#src/protocol/areas/platform/session.js";
import { RenderingMessageType } from "#src/protocol/areas/ui/rendering.js";
import { credentials } from "#src/web-apis/storage/services/credentials.js";

import { createFakeIde } from "./fake-ide.ts";
import { runProvider } from "./run-provider.ts";

const GREET = "com.example.greet";
const PATH = "/notes/a.md";

test("a provider under test has the methods of the language a built plugin brings along", async () => {
  const { items } = await runProvider({
    kind: "completion",
    provider: {
      filePatterns: ["*.md"],
      run: () => [...Iterator.zip([["alpha"], [1]])].map(([label, count]) => ({ label: `${label} ${count}` }))
    },
    document: {
      text: "al",
      offset: 2
    }
  });
  assert.deepEqual(
    items.map(({ label }) => label),
    ["alpha 1"]
  );
});

test("runProvider asks the real feature: defaults are filled in and the answer is checked", async () => {
  const { items } = await runProvider({
    kind: "completion",
    provider: {
      filePatterns: ["*.md"],
      run: () => [{ label: "alpha" }]
    },
    document: {
      text: "say al",
      offset: 6
    }
  });
  assert.deepEqual(items, [
    {
      label: "alpha",
      insertText: "alpha",
      replaceStart: 4,
      replaceEnd: 6
    }
  ]);
});

test("runProvider hands the provider the document and answers nothing for a provider that breaks", async () => {
  const seen: unknown[] = [];
  const diagnostics = await runProvider({
    kind: "diagnostics",
    provider: {
      filePatterns: ["*.md"],
      run(document) {
        seen.push(document);
        return [];
      }
    },
    document: {
      text: "x",
      path: PATH,
      languageId: "markdown"
    }
  });
  assert.deepEqual(diagnostics, []);
  assert.deepEqual(seen, [
    {
      path: PATH,
      languageId: "markdown",
      text: "x",
      version: 1,
      options: {}
    }
  ]);
});

test("the fake IDE records the messages and the commits of a tool window it opens", async () => {
  const ide = await createFakeIde({
    toolWindows: {
      main: Counter
    }
  });
  await ide.openSurface("main");
  assert.equal(ide.messages[0]?.type, SessionMessageType.HELLO);
  assert.ok(ide.ops.length > 0);
  assert.equal(ide.sent(RenderingMessageType.COMMIT).length, ide.commits.length);
  await ide.stop();
});

test("the fake IDE holds documents and applies edits atomically with the version guard", async () => {
  const ide = await createFakeIde({
    documents: {
      [PATH]: "hello world"
    }
  });
  const { readDocument, applyEdits } = await import("#src/ide/editor/documents/documents.js");
  const document = await readDocument(PATH);
  assert.equal(document?.text, "hello world");
  await applyEdits({
    path: PATH,
    version: document?.version,
    edits: [
      {
        start: 0,
        end: 5,
        text: "bye"
      },
      {
        start: 6,
        end: 11,
        text: "all"
      }
    ]
  });
  assert.equal(ide.files.get(PATH)?.text, "bye all");
  await assert.rejects(
    applyEdits({
      path: PATH,
      version: document?.version,
      edits: []
    })
  );
  await ide.stop();
});

test("performAction and openSurface drive the plugin the way the host does", async () => {
  const run: unknown[] = [];
  const ide = await createFakeIde({
    actions: {
      [GREET](context) {
        run.push(context.path);
      }
    }
  });
  await ide.performAction(GREET, { path: PATH });
  assert.deepEqual(run, [PATH]);
  await ide.stop();
});

test("a file-wide fix keeps its scope on the wire", async () => {
  const fileWide = await runProvider({
    kind: "diagnostics",
    provider: {
      filePatterns: ["*"],
      run: () => [
        {
          start: 0,
          end: 1,
          message: "m",
          fixes: [
            {
              title: "Fix all",
              scope: FixScope.FILE,
              edits: [
                {
                  start: 0,
                  end: 1,
                  text: "y"
                }
              ]
            }
          ]
        }
      ]
    },
    document: {
      text: "x"
    }
  });
  assert.equal(fileWide[0]?.fixes?.[0]?.scope, "file");
});

test("runProvider answers the host calls a provider makes, and names one nobody answered", async () => {
  const provider = {
    filePatterns: ["*.txt"],
    async run() {
      const saved = await credentials.get({
        password: true,
        id: "token"
      });
      return [
        {
          start: 0,
          end: 1,
          message: `token ${saved?.password ?? null}`
        }
      ];
    }
  };
  const document = { text: "x" };
  const defaulted = await runProvider({
    kind: "diagnostics",
    provider,
    document
  });
  assert.equal(defaulted[0]?.message, "token null");
  const answered = await runProvider({
    kind: "diagnostics",
    provider,
    document: {
      text: "x",
      version: 2
    },
    answers: {
      [SecretsMessageType.READ_SECRET]: () => "abc"
    }
  });
  assert.equal(answered[0]?.message, "token abc");
  await assert.rejects(
    runProvider({
      kind: "diagnostics",
      provider: {
        filePatterns: ["*.txt"],
        run: async () => [
          {
            start: 0,
            end: 1,
            message: JSON.stringify(await readThemeColors())
          }
        ]
      },
      document
    }),
    /"readThemeColors".*answers/
  );
});
