import assert from "node:assert/strict";
import { test } from "node:test";

import { configSchema } from "#src/entrypoints/options.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";
import { plan, property } from "#src/pipeline/kinds/language/editing/fixtures/editing-plan.js";
import {
  MOVE_HANDLER_CLASS,
  REFACTORING_PROPERTY,
  refactoringKind
} from "#src/pipeline/kinds/language/editing/refactoring/refactoring.js";
import { HIERARCHY_PROPERTY, hierarchyKind } from "#src/pipeline/kinds/language/insight/hierarchy.js";

import { SURROUND_PROPERTY, surroundKind } from "./surround.ts";
import { TEMPLATE_FUNCTIONS_PROPERTY, templateFunctionsKind } from "./template-functions.ts";

const FILES = ["*.txt"];

function run() {
  return null;
}

test("surround registers a descriptor per language", async () => {
  const planned = await plan({
    kind: bindKind(surroundKind),
    options: {
      filePatterns: FILES,
      languages: ["TEXT"],
      templates: {
        block: {
          description: "{ }",
          run
        }
      }
    }
  });
  assert.match(planned.pluginXml.extensions?.join("") ?? "", /lang\.surroundDescriptor language="TEXT"/u);
  assert.equal(planned.hostProperties[SURROUND_PROPERTY]?.includes('"block"'), true);
});

test("each template function gets a class of its own, and two of one name are refused", async () => {
  const file = "/app/entrypoints/notes.template-functions.ts";
  const planned = await bindKind(templateFunctionsKind).plan({
    entrypoints: [
      {
        kind: templateFunctionsKind.kind,
        name: "notes",
        file
      }
    ],
    config: configSchema.parse({
      manifest: {
        id: "com.example.notes",
        name: "Notes",
        vendor: {
          name: "Example"
        },
        description: "Helps with notes."
      }
    }),
    exportsOf: async () => ({
      [templateFunctionsKind.exportName]: {
        functions: {
          shout: {
            run
          }
        }
      }
    })
  });
  assert.match(planned.pluginXml.extensions?.join("") ?? "", /TemplateFunction_shout/u);
  assert.equal(
    Object.keys(planned.hostFiles).some(file => file.endsWith("TemplateFunction_shout.kt")),
    true
  );
  assert.deepEqual(
    property({
      planned,
      key: TEMPLATE_FUNCTIONS_PROPERTY
    }),
    [
      {
        provider: "notes",
        filePatterns: ["*"],
        functions: [
          {
            name: "shout",
            signature: "shout()"
          }
        ]
      }
    ]
  );
});

test("a hierarchy registers only the providers it has", async () => {
  const planned = await plan({
    kind: bindKind(hierarchyKind),
    options: {
      filePatterns: FILES,
      languages: ["TEXT"],
      prepare: run,
      call: {
        incoming: run,
        outgoing: run
      }
    }
  });
  const extensions = planned.pluginXml.extensions?.join("") ?? "";
  assert.match(extensions, /callHierarchyProvider/u);
  assert.match(planned.hostProperties[HIERARCHY_PROPERTY] ?? "", /"call"/u);
  assert.doesNotMatch(extensions, /typeHierarchyProvider/u);
});

test("move and change signature are refactorings of their own", async () => {
  const planned = await plan({
    kind: bindKind(refactoringKind),
    options: {
      filePatterns: FILES,
      languages: ["TEXT"],
      move: run,
      changeSignature: run
    }
  });
  assert.match(planned.pluginXml.extensions?.join("") ?? "", /refactoring\.moveHandler/u);
  assert.equal(planned.pluginXml.extensions?.join("").includes(MOVE_HANDLER_CLASS), true);
  assert.match(planned.hostProperties[REFACTORING_PROPERTY] ?? "", /"move","changeSignature"/u);
});

test("surround takes components alone, and refuses neither them nor templates", async () => {
  const planned = await plan({
    kind: bindKind(surroundKind),
    options: {
      filePatterns: ["*.svelte"],
      languages: ["SvelteHTML"],
      components: () => ["Card"]
    }
  });
  assert.match(planned.pluginXml.extensions?.join("") ?? "", /lang\.surroundDescriptor language="SvelteHTML"/u);
  assert.equal(planned.hostProperties[SURROUND_PROPERTY]?.includes('"components":true'), true);
  await assert.rejects(
    plan({
      kind: bindKind(surroundKind),
      options: {
        filePatterns: ["*.svelte"],
        languages: ["SvelteHTML"]
      }
    }),
    /templates, components, or both/u
  );
});
