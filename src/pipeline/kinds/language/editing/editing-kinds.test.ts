import assert from "node:assert/strict";
import { test } from "node:test";

import { z } from "zod";

import { configSchema } from "#src/entrypoints/options.js";
import type { ExtensionPoint } from "#src/metadata/model.js";
import { splitForDevelopment } from "#src/pipeline/descriptor/dev-descriptor.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKind } from "#src/pipeline/kinds/definition.js";

import { CODE_STYLE_PROPERTY, codeStyleKind, INDENT_OPTIONS_CLASS, RIGHT_MARGIN_CLASS } from "./code-style.ts";
import { FORMATTER_PROPERTY, formatterKind, FORMATTING_SERVICE_CLASS } from "./formatter.ts";
import { POSTFIX_PROPERTY, POSTFIX_PROVIDER_CLASS, postfixKind } from "./postfix.ts";
import {
  INLINE_HANDLER_CLASS,
  REFACTORING_PROPERTY,
  REFACTORING_SUPPORT_CLASS,
  refactoringKind
} from "./refactoring.ts";
import { RENAME_HANDLER_CLASS, RENAME_PROPERTY, renameKind } from "./rename.ts";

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

function run() {
  return null;
}

const FILES = ["*.md"];

function template(example: string) {
  return {
    example,
    run
  };
}

function postfix({ languages = ["TEXT"], example = "<expr>" } = {}) {
  return {
    filePatterns: FILES,
    languages,
    templates: {
      tag: template(example)
    }
  };
}

function plan({ kind, options }: { kind: EntrypointKind; options?: Readonly<Record<string, unknown>> }) {
  const file = `/app/entrypoints/notes.${kind.kind}.ts`;
  return kind.plan({
    entrypoints:
      options === undefined
        ? []
        : [
            {
              kind: kind.kind,
              name: "notes",
              file
            }
          ],
    config: CONFIG,
    exportsOf: async () => ({ [kind.kind]: options })
  });
}

function property({ planned, key }: { planned: Awaited<ReturnType<typeof plan>>; key: string }) {
  const value = planned.hostProperties[key];
  return value === undefined ? undefined : z.unknown().parse(JSON.parse(value));
}

test("postfix registers its provider once per language and lists the templates for the host", async () => {
  const planned = await plan({
    kind: bindKind(postfixKind),
    options: postfix({ languages: ["TEXT", "Markdown"] })
  });
  const extensions = planned.pluginXml.extensions?.join("\n") ?? "";
  assert.equal(extensions.split(POSTFIX_PROVIDER_CLASS).length, 3);
  assert.match(extensions, /language="Markdown"/u);
  assert.deepEqual(
    property({
      planned,
      key: POSTFIX_PROPERTY
    }),
    [
      {
        provider: "notes",
        filePatterns: FILES,
        languages: ["TEXT", "Markdown"],
        templates: [
          {
            key: "tag",
            example: "<expr>"
          }
        ]
      }
    ]
  );
  assert.deepEqual(planned.entryModule.features, ['postfixFeature({ "notes": postfix0 })']);
});

test("a wrong postfix option is refused with what to write", async () => {
  await assert.rejects(
    plan({
      kind: bindKind(postfixKind),
      options: {
        ...postfix(),
        templates: {
          "my key": template("x")
        }
      }
    }),
    /templates/u
  );
  await assert.rejects(
    plan({
      kind: bindKind(postfixKind),
      options: {
        ...postfix(),
        languages: []
      }
    }),
    /languages names the IDE language ids/u
  );
});

test("rename and formatter each register one host class and tell the host their files", async () => {
  const renaming = await plan({
    kind: bindKind(renameKind),
    options: {
      filePatterns: FILES,
      run
    }
  });
  assert.match(renaming.pluginXml.extensions?.join("") ?? "", new RegExp(RENAME_HANDLER_CLASS, "u"));
  assert.deepEqual(
    property({
      planned: renaming,
      key: RENAME_PROPERTY
    }),
    [
      {
        provider: "notes",
        filePatterns: FILES
      }
    ]
  );

  const formatting = await plan({
    kind: bindKind(formatterKind),
    options: {
      filePatterns: FILES,
      name: "Tidy",
      run
    }
  });
  assert.match(formatting.pluginXml.extensions?.join("") ?? "", new RegExp(FORMATTING_SERVICE_CLASS, "u"));
  assert.deepEqual(
    property({
      planned: formatting,
      key: FORMATTER_PROPERTY
    }),
    [
      {
        provider: "notes",
        filePatterns: FILES,
        name: "Tidy",
        formatsSelection: false,
        optimizesImports: false
      }
    ]
  );
  // A function added or removed changes only what the host reads again, so it applies live
  const extended = await plan({
    kind: bindKind(formatterKind),
    options: {
      filePatterns: FILES,
      name: "Tidy",
      run,
      formatRange: run,
      optimizeImports: run
    }
  });
  assert.deepEqual(extended.pluginXml, formatting.pluginXml);
  assert.deepEqual(
    property({
      planned: extended,
      key: FORMATTER_PROPERTY
    }),
    [
      {
        provider: "notes",
        filePatterns: FILES,
        name: "Tidy",
        formatsSelection: true,
        optimizesImports: true
      }
    ]
  );
});

test("a code style is data only, and sets at least one thing", async () => {
  const planned = await plan({
    kind: bindKind(codeStyleKind),
    options: {
      filePatterns: FILES,
      tabWidth: 2,
      useTabs: false
    }
  });
  assert.deepEqual(planned.entryModule, {});
  assert.deepEqual(
    property({
      planned,
      key: CODE_STYLE_PROPERTY
    }),
    [
      {
        provider: "notes",
        filePatterns: FILES,
        tabWidth: 2,
        useTabs: false
      }
    ]
  );
  assert.match(planned.pluginXml.extensions?.join("") ?? "", new RegExp(INDENT_OPTIONS_CLASS, "u"));
  // A margin added later changes only what the host reads, so it applies live
  const wrapped = await plan({
    kind: bindKind(codeStyleKind),
    options: {
      filePatterns: FILES,
      rightMargin: 100
    }
  });
  assert.deepEqual(wrapped.pluginXml, planned.pluginXml);
  assert.match(wrapped.pluginXml.extensions?.join("") ?? "", new RegExp(RIGHT_MARGIN_CLASS, "u"));
  await assert.rejects(
    plan({
      kind: bindKind(codeStyleKind),
      options: {
        filePatterns: FILES
      }
    }),
    /at least one of/u
  );
});

/** What a dev run registers live for a kind's lines of the descriptor; every point of these kinds is dynamic. */
function liveContributions(extensions: readonly string[]) {
  const { contributions } = splitForDevelopment({
    pluginXml: `<idea-plugin>\n  <extensions defaultExtensionNs="com.intellij">\n${extensions.join("\n")}\n  </extensions>\n</idea-plugin>\n`,
    facts: {
      pointOf(name) {
        const point: ExtensionPoint = {
          name,
          area: "application",
          isDynamic: true,
          declaringPlugin: "com.intellij",
          kind: "interface",
          attributes: [],
          apiStatus: [],
          uses: 0
        };
        return point;
      },
      topicOf: () => undefined
    }
  });
  assert.ok(contributions.every(({ isStatic }) => !isStatic));
  return contributions.map(({ xml }) => xml);
}

const EDITS = [
  {
    kind: bindKind(postfixKind),
    key: POSTFIX_PROPERTY,
    before: postfix(),
    after: postfix({ example: "{expr}" })
  },
  {
    kind: bindKind(renameKind),
    key: RENAME_PROPERTY,
    before: {
      filePatterns: FILES,
      run
    },
    after: {
      filePatterns: ["*.txt"],
      run
    }
  },
  {
    kind: bindKind(formatterKind),
    key: FORMATTER_PROPERTY,
    before: {
      filePatterns: FILES,
      run
    },
    after: {
      filePatterns: FILES,
      name: "Tidy",
      run
    }
  },
  {
    kind: bindKind(codeStyleKind),
    key: CODE_STYLE_PROPERTY,
    before: {
      filePatterns: FILES,
      tabWidth: 2
    },
    after: {
      filePatterns: FILES,
      tabWidth: 4
    }
  }
];

for (const { kind, key, before, after } of EDITS) {
  // A code style registers the indent options provider and the right margin modifier
  const contributions = key === CODE_STYLE_PROPERTY ? 2 : 1;
  test(`adding, editing and removing a ${kind.kind} entrypoint apply live in a dev run`, async () => {
    const none = await plan({ kind });
    const added = await plan({
      kind,
      options: before
    });
    const edited = await plan({
      kind,
      options: after
    });
    // Added and removed: contributions the host registers and disposes itself, and a property it reads again
    assert.deepEqual(liveContributions(none.pluginXml.extensions ?? []), []);
    assert.equal(liveContributions(added.pluginXml.extensions ?? []).length, contributions);
    assert.equal(
      property({
        planned: none,
        key
      }),
      undefined
    );
    // Edited: the registration stays and only the property the host reads again changes
    assert.deepEqual(edited.pluginXml, added.pluginXml);
    assert.notDeepEqual(
      property({
        planned: edited,
        key
      }),
      property({
        planned: added,
        key
      })
    );
  });
}

test("a refactoring entrypoint registers per language, and its functions and files change only the property", async () => {
  const kind = bindKind(refactoringKind);
  const options = {
    filePatterns: FILES,
    languages: ["TEXT"],
    inline: run
  };
  const one = await plan({
    kind,
    options
  });
  const edited = await plan({
    kind,
    options: {
      ...options,
      extractVariable: run
    }
  });
  assert.deepEqual(liveContributions((await plan({ kind })).pluginXml.extensions ?? []), []);
  const registered = liveContributions(one.pluginXml.extensions ?? []).join("");
  assert.ok(registered.includes(REFACTORING_SUPPORT_CLASS) && registered.includes(INLINE_HANDLER_CLASS));
  assert.deepEqual(edited.pluginXml, one.pluginXml);
  assert.notDeepEqual(
    property({
      planned: edited,
      key: REFACTORING_PROPERTY
    }),
    property({
      planned: one,
      key: REFACTORING_PROPERTY
    })
  );
});

test("a language added to a postfix entrypoint registers the provider for it live", async () => {
  const kind = bindKind(postfixKind);
  const one = await plan({
    kind,
    options: postfix()
  });
  const two = await plan({
    kind,
    options: postfix({ languages: ["TEXT", "Markdown"] })
  });
  const before = liveContributions(one.pluginXml.extensions ?? []);
  const added = liveContributions(two.pluginXml.extensions ?? []).filter(xml => !before.includes(xml));
  assert.equal(added.length, 1);
  assert.match(added[0] ?? "", /language="Markdown"/u);
});
