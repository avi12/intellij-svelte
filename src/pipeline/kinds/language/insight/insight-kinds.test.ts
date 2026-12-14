import assert from "node:assert/strict";
import { test } from "node:test";

import { beforeRunFeature } from "#src/app/features/execution/before-run.js";
import { consoleLinksFeature } from "#src/app/features/execution/console-links.js";
import { codeVisionFeature } from "#src/app/features/language/code-vision.js";
import { diagnosticsFeature } from "#src/app/features/language/diagnostics.js";
import { signatureHelpFeature } from "#src/app/features/language/signature-help.js";
import { configSchema } from "#src/entrypoints/options.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKind } from "#src/pipeline/kinds/definition.js";
import { beforeRunKind } from "#src/pipeline/kinds/execution/before-run.js";
import { describeOptions } from "#src/pipeline/kinds/language/insight/inspection-options.js";
import { BeforeRunMessageType } from "#src/protocol/areas/execution/before-run.js";
import { ConsoleLinksMessageType } from "#src/protocol/areas/execution/console-links.js";
import { SignatureHelpMessageType } from "#src/protocol/areas/language/completion/signature-help.js";
import { CodeVisionMessageType } from "#src/protocol/areas/language/insight/code-vision.js";
import { DiagnosticsMessageType } from "#src/protocol/areas/language/insight/diagnostics.js";
import { inlaysSchema } from "#src/protocol/areas/language/insight/inlays.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { codeVisionKind } from "./code-vision.ts";
import { signatureHelpKind } from "./signature-help.ts";

const CONFIG = configSchema.parse({
  manifest: {
    id: "com.example.notes",
    name: "Notes",
    vendor: {
      name: "Example"
    },
    description: "Helps with notes."
  }
});

const DOCUMENT = {
  provider: "notes",
  path: "/a.md",
  languageId: "markdown",
  text: "see TODO-1",
  version: 1
};

function plan({ kind, options }: { kind: EntrypointKind; options: Readonly<Record<string, unknown>> }) {
  const file = `/app/entrypoints/notes.${kind.kind}.ts`;
  return kind.plan({
    entrypoints: [
      {
        kind: kind.kind,
        name: "notes",
        file
      }
    ],
    config: CONFIG,
    exportsOf: () => Promise.resolve({ default: options })
  });
}

function run() {
  return [];
}

test("each new kind declares its extension and the host's settings", async () => {
  const filePatterns = ["*.md"];
  const signature = await plan({
    kind: bindKind(signatureHelpKind),
    options: {
      filePatterns,
      run
    }
  });
  assert.match(signature.pluginXml.extensions?.join("") ?? "", /codeInsight\.parameterInfo language=""/u);

  const vision = await plan({
    kind: bindKind(codeVisionKind),
    options: {
      filePatterns,
      run
    }
  });
  assert.match(vision.pluginXml.extensions?.join("") ?? "", /daemonBoundCodeVisionProvider/u);
  assert.match(vision.hostProperties["codeVision"] ?? "", /"groupId":"com\.example\.notes\.codeVision"/u);

  const before = await plan({
    kind: bindKind(beforeRunKind),
    options: {
      run
    }
  });
  assert.match(before.pluginXml.extensions?.join("") ?? "", /NotesBeforeRunProvider/u);
  assert.equal(Object.keys(before.hostFiles).length, 1);
});

test("a click on code vision runs the function of that entry", async () => {
  let clicks = 0;
  const ide = await createFakeIde({
    features: [
      codeVisionFeature({
        notes: {
          run: () => [
            {
              start: 0,
              end: 3,
              text: "Click",
              onClick() {
                clicks += 1;
              }
            }
          ]
        }
      })
    ]
  });
  const [entry] = await ide.host.sendMessage(CodeVisionMessageType.CODE_VISION, DOCUMENT);
  await ide.host.sendMessage(CodeVisionMessageType.CODE_VISION_CLICK, {
    provider: "notes",
    clickId: entry?.clickId ?? ""
  });
  assert.equal(clicks, 1);
});

test("signature help, console links and before-run tasks answer the host", async () => {
  const ide = await createFakeIde({
    features: [
      signatureHelpFeature({
        notes: {
          run: () => ({ signatures: [{ label: "f(a)" }] })
        }
      }),
      consoleLinksFeature({
        notes: {
          run: line => [
            {
              start: line.indexOf("TODO"),
              end: line.length,
              url: "https://example.com/1"
            }
          ]
        }
      }),
      beforeRunFeature({
        notes: {
          run: ({ configurationName }) => configurationName !== "blocked"
        }
      })
    ]
  });
  const help = await ide.host.sendMessage(SignatureHelpMessageType.SIGNATURE_HELP, {
    ...DOCUMENT,
    offset: 0
  });
  assert.equal(help?.signatures[0]?.label, "f(a)");
  assert.equal(help.activeParameter, 0);

  const links = await ide.host.sendMessage(ConsoleLinksMessageType.CONSOLE_LINKS, {
    provider: "notes",
    text: DOCUMENT.text
  });
  assert.equal(links[0]?.start, 4);

  const refused = await ide.host.sendMessage(BeforeRunMessageType.BEFORE_RUN_TASK, {
    provider: "notes",
    configurationName: "blocked",
    projectPath: null
  });
  assert.match(refused.problem ?? "", /stopped the run/u);
});

test("an inlay is a picture or a text hint, never both", () => {
  const [hint] = inlaysSchema.parse([
    {
      offset: 0,
      text: "name:"
    }
  ]);
  assert.deepEqual(hint, {
    offset: 0,
    text: "name:",
    placement: "inline"
  });
  assert.ok(
    !inlaysSchema.safeParse([
      {
        offset: 0,
        text: "a",
        image: {
          svg: "<svg/>"
        }
      }
    ]).success
  );
});

test("an inspection's settings are spelled out, and run reads the user's values over the defaults", async () => {
  const options = {
    maxLength: 80,
    isStrict: {
      value: false,
      label: "Strict"
    }
  };
  assert.deepEqual(
    describeOptions(options).map(({ label }) => label),
    ["Max length", "Strict"]
  );

  const ide = await createFakeIde({
    features: [
      diagnosticsFeature({
        notes: {
          options,
          run: ({ options: values }) => [
            {
              start: 0,
              end: 1,
              message: JSON.stringify(values)
            }
          ]
        }
      })
    ]
  });
  const [problem] = await ide.host.sendMessage(DiagnosticsMessageType.DIAGNOSE, {
    ...DOCUMENT,
    options: {
      maxLength: 100
    }
  });
  assert.equal(problem?.message, '{"maxLength":100,"isStrict":false}');
});

test("a click runs the handler the provider has now, so a line printed before an edit runs the edited one", async () => {
  const clicked: string[] = [];
  const providers = {
    notes: {
      run: (line: string) => [
        {
          start: 0,
          end: line.length,
          onClick() {
            clicked.push("old");
          }
        }
      ]
    }
  };
  const ide = await createFakeIde({ features: [consoleLinksFeature(providers)] });
  const line = {
    provider: "notes",
    text: "TODO"
  };
  const links = await ide.host.sendMessage(ConsoleLinksMessageType.CONSOLE_LINKS, line);
  assert.equal(links[0]?.isClickable, true);
  providers.notes = {
    run: text => [
      {
        start: 0,
        end: text.length,
        onClick() {
          clicked.push("new");
        }
      }
    ]
  };
  await ide.host.sendMessage(ConsoleLinksMessageType.CONSOLE_LINK_CLICK, {
    ...line,
    start: 0,
    end: 4
  });
  assert.deepEqual(clicked, ["new"]);
});
