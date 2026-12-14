import assert from "node:assert/strict";
import { test } from "node:test";

import { diagnosticsFeature } from "#src/app/features/language/diagnostics.js";
import { hoverFeature } from "#src/app/features/language/hover.js";
import { intentionsFeature } from "#src/app/features/language/intentions.js";
import { inlaysFeature } from "#src/app/features/language/markers/inlays.js";
import { referencesFeature } from "#src/app/features/language/references.js";
import { IntentionsMessageType } from "#src/protocol/areas/language/completion/intentions.js";
import { DiagnosticsMessageType } from "#src/protocol/areas/language/insight/diagnostics.js";
import { HoverMessageType } from "#src/protocol/areas/language/insight/hover.js";
import { InlaysMessageType } from "#src/protocol/areas/language/insight/inlays.js";
import { ReferencesMessageType } from "#src/protocol/areas/language/insight/references.js";

import { DOCUMENT, PROVIDER, startFakeHost } from "./fixtures.ts";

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
  const diagnostics = await host.sendMessage(DiagnosticsMessageType.DIAGNOSE, {
    provider: PROVIDER,
    ...DOCUMENT
  });
  assert.deepEqual(seen, [
    {
      ...DOCUMENT,
      options: {}
    }
  ]);
  assert.equal(diagnostics.length, 2);
  assert.equal(diagnostics[0]?.fixes?.[0]?.title, "Remove");
  assert.equal(diagnostics[1]?.severity, undefined);
  stop();
});

test("inlays fills in the size, and references a target that is a whole file, a declaration by default", async () => {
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
          },
          {
            start: 4,
            end: 9,
            target: {
              path: "/notes/impl.md",
              start: 3,
              end: 8
            },
            role: "implementation",
            usageType: "Mention"
          }
        ]
      }
    })
  ]);
  const request = {
    provider: PROVIDER,
    ...DOCUMENT
  };
  assert.deepEqual(await host.sendMessage(InlaysMessageType.INLAYS, request), [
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
  assert.deepEqual(await host.sendMessage(ReferencesMessageType.REFERENCES, request), [
    {
      start: 4,
      end: 9,
      target: {
        path: "/notes/hello.md",
        start: 0,
        end: 0
      },
      canRename: false,
      role: "declaration"
    },
    {
      start: 4,
      end: 9,
      target: {
        path: "/notes/impl.md",
        start: 3,
        end: 8
      },
      canRename: false,
      role: "implementation",
      usageType: "Mention"
    }
  ]);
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
    await host.sendMessage(HoverMessageType.HOVER, {
      ...request,
      offset: 1
    }),
    null
  );
  assert.deepEqual(
    await host.sendMessage(HoverMessageType.HOVER, {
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
    await host.sendMessage(IntentionsMessageType.INTENTIONS, {
      ...request,
      offset: 0
    }),
    []
  );
  assert.deepEqual(
    await host.sendMessage(IntentionsMessageType.INTENTIONS, {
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
