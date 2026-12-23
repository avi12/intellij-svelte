import assert from "node:assert/strict";
import { test } from "node:test";

import { configSchema } from "#src/entrypoints/options.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKind } from "#src/pipeline/kinds/definition.js";

import {
  COMPLETION_CONTRIBUTOR_CLASS,
  COMPLETION_DOCUMENTATION_CLASS,
  COMPLETION_PROPERTY,
  COMPLETION_TYPED_HANDLER_CLASS,
  completionKind
} from "./completion/completion.ts";
import { INTENTION_ACTION_CLASS, INTENTIONS_PROPERTY, intentionsKind } from "./completion/intentions.ts";
import {
  DIAGNOSTICS_PROPERTY,
  diagnosticsKind,
  EXTERNAL_ANNOTATOR_CLASS,
  INSPECTION_CLASS
} from "./insight/diagnostics.ts";
import { HOVER_PROPERTY, HOVER_TARGET_PROVIDER_CLASS, hoverKind } from "./insight/hover.ts";
import {
  HINT_CLICK_HANDLER_CLASS,
  HINTS_ID,
  HINTS_LANGUAGE_PROVIDER_CLASS,
  HINTS_PROVIDER_CLASS,
  INLAY_ACTIVITY_CLASS,
  INLAYS_PROPERTY,
  inlaysKind
} from "./insight/inlays.ts";
import {
  CSS_USAGES_PROVIDER_CLASS,
  GOTO_DECLARATION_CLASS,
  GOTO_SUPER_CLASS,
  REFERENCE_CONTRIBUTOR_CLASS,
  REFERENCES_PROPERTY,
  REFERENCES_SEARCH_CLASS,
  referencesKind
} from "./insight/references.ts";
import { filePatternsSchema } from "./language-kind.ts";
import { LANGUAGE_KINDS } from "./language-kinds.ts";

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
  return [];
}

/** The export a language kind reads: its name in camel case. */
// The name a kind's feature and host property go by, which stays when its file suffix is renamed
function exportOf({ exportName }: EntrypointKind) {
  return exportName;
}

function plan({
  kind,
  name,
  options
}: {
  kind: EntrypointKind;
  name: string;
  options: Readonly<Record<string, unknown>>;
}) {
  const file = `/app/entrypoints/${name}.${kind.kind}.ts`;
  return kind.plan({
    entrypoints: [
      {
        kind: kind.kind,
        name,
        file
      }
    ],
    config: CONFIG,
    exportsOf: async () => ({ default: options })
  });
}

test("the language kinds are the providers, each named by its file", () => {
  assert.deepEqual(
    LANGUAGE_KINDS.map(kind => kind.kind),
    [
      diagnosticsKind.kind,
      "highlighting",
      inlaysKind.kind,
      "previews",
      completionKind.kind,
      "inline-completion",
      hoverKind.kind,
      referencesKind.kind,
      intentionsKind.kind,
      "signature-help",
      "code-lens",
      "folding",
      "markers",
      "gutter-text",
      "banner"
    ]
  );
  for (const kind of LANGUAGE_KINDS) {
    assert.ok(kind.pattern.test(`todo-lines.${kind.kind}`), kind.kind);
    assert.ok(!kind.pattern.test(kind.kind), kind.kind);
  }
});

test("a provider needs only filePatterns and run: the entry imports it and hands it to its feature by name", async () => {
  for (const kind of LANGUAGE_KINDS) {
    const { entryModule, hostProperties } = await plan({
      kind,
      name: "todo-lines",
      options: {
        filePatterns: ["*.md", "*.{ts,js}"],
        run,
        find: run
      }
    });
    assert.deepEqual(
      entryModule,
      {
        isProvidedByDevelopment: true,
        imports: [
          `import { default as ${exportOf(kind)}0 } from "/app/entrypoints/todo-lines.${kind.kind}.ts";`,
          `import { ${exportOf(kind)}Feature } from "intellij-svelte/language";`
        ],
        features: [`${exportOf(kind)}Feature({ "todo-lines": ${exportOf(kind)}0 })`]
      },
      kind.kind
    );
    const [provider] = JSON.parse(hostProperties[exportOf(kind)] ?? "[]");
    assert.equal(provider.provider, "todo-lines", kind.kind);
    assert.deepEqual(provider.filePatterns, ["*.md", "*.{ts,js}"], kind.kind);
  }
});

test("options that do not fit fail the plan, naming the file and the fix", async () => {
  const cases = [
    {
      options: {
        run
      },
      fix: /filePatterns/u
    },
    {
      options: {
        filePatterns: [],
        run
      },
      fix: /\["\*\.md"\]/u
    },
    {
      options: {
        filePatterns: [String.raw`src\**\*.md`],
        run
      },
      fix: /"\/" between folders/u
    },
    {
      options: {
        filePatterns: ["*.{ts,js"],
        run
      },
      fix: /brace/u
    },
    {
      options: {
        filePatterns: ["*.md"]
      },
      fix: /(?:run|find)\(document\)/u
    }
  ];
  for (const kind of LANGUAGE_KINDS) {
    for (const { options, fix } of cases) {
      await assert.rejects(
        plan({
          kind,
          name: "todo",
          options
        }),
        (error: Error) =>
          error.message.startsWith(`/app/entrypoints/todo.${kind.kind}.ts: `) && fix.test(error.message),
        `${kind.kind} ${fix}`
      );
    }
  }
});

test("diagnostics declares the annotator once and one inspection per provider, named from the file by default", async () => {
  const { pluginXml, hostProperties } = await plan({
    kind: bindKind(diagnosticsKind),
    name: "todo-lines",
    options: {
      filePatterns: ["*.md"],
      run
    }
  });
  assert.deepEqual(pluginXml.extensions, [
    `<externalAnnotator language="" implementationClass="${EXTERNAL_ANNOTATOR_CLASS}"/>`,
    `<localInspection shortName="ComExampleNotesTodoLines" displayName="Todo lines" groupName="Notes" enabledByDefault="true" level="WARNING" dumbAware="true" implementationClass="${INSPECTION_CLASS}"/>`
  ]);
  assert.deepEqual(JSON.parse(hostProperties[DIAGNOSTICS_PROPERTY] ?? ""), [
    {
      provider: "todo-lines",
      filePatterns: ["*.md"],
      shortName: "ComExampleNotesTodoLines",
      description: "Todo lines"
    }
  ]);
});

test("diagnostics takes the inspection's names, level and state from the options", async () => {
  const { pluginXml } = await plan({
    kind: bindKind(diagnosticsKind),
    name: "todo",
    options: {
      filePatterns: ["*.md"],
      shortName: "TodoLine",
      displayName: 'A "todo" is left',
      description: "<b>Finds</b> todos",
      level: "weakWarning",
      isEnabledByDefault: false,
      run
    }
  });
  assert.equal(
    pluginXml.extensions?.[1],
    `<localInspection shortName="TodoLine" displayName="A &quot;todo&quot; is left" groupName="Notes" enabledByDefault="false" level="WEAK WARNING" dumbAware="true" implementationClass="${INSPECTION_CLASS}"/>`
  );
  await assert.rejects(
    plan({
      kind: bindKind(diagnosticsKind),
      name: "todo",
      options: {
        filePatterns: ["*.md"],
        level: "fatal",
        run
      }
    }),
    /level/u
  );
});

test("inlays, completion, hover and references each declare their host classes", async () => {
  const options = {
    filePatterns: ["*.md"],
    run
  };
  async function extensionsOf(kind: EntrypointKind) {
    const { pluginXml } = await plan({
      kind,
      name: "notes",
      options
    });
    return pluginXml.extensions;
  }

  assert.deepEqual(await extensionsOf(bindKind(inlaysKind)), [
    `<postStartupActivity implementation="${INLAY_ACTIVITY_CLASS}"/>`,
    `<metaLanguageProvider implementation="${HINTS_LANGUAGE_PROVIDER_CLASS}"/>`,
    `<codeInsight.declarativeInlayProvider language="${HINTS_ID}" providerId="${HINTS_ID}" implementationClass="${HINTS_PROVIDER_CLASS}" isEnabledByDefault="true" group="VALUES_GROUP" bundle="messages.HostHintsBundle" nameKey="hints.name" descriptionKey="hints.description"/>`,
    `<codeInsight.inlayActionHandler handlerId="${HINTS_ID}.open" implementationClass="${HINT_CLICK_HANDLER_CLASS}"/>`
  ]);
  assert.deepEqual(await extensionsOf(bindKind(completionKind)), [
    `<completion.contributor language="any" implementationClass="${COMPLETION_CONTRIBUTOR_CLASS}" order="first"/>`,
    `<platform.backend.documentation.lookupElementTargetProvider implementation="${COMPLETION_DOCUMENTATION_CLASS}" order="first"/>`
  ]);
  assert.deepEqual(await extensionsOf(bindKind(hoverKind)), [
    `<platform.backend.documentation.targetProvider implementation="${HOVER_TARGET_PROVIDER_CLASS}"/>`
  ]);
  assert.deepEqual(await extensionsOf(bindKind(referencesKind)), [
    `<gotoDeclarationHandler implementation="${GOTO_DECLARATION_CLASS}"/>`,
    `<psi.referenceContributor language="" implementation="${REFERENCE_CONTRIBUTOR_CLASS}"/>`,
    `<referencesSearch implementation="${REFERENCES_SEARCH_CLASS}"/>`,
    `<typeDeclarationProvider implementation="com.avi12.intellijsvelte.references.HostTypeDeclarationProvider"/>`,
    `<definitionsScopedSearch implementation="com.avi12.intellijsvelte.references.HostImplementationsSearch"/>`,
    `<usageTypeProvider implementation="com.avi12.intellijsvelte.references.HostUsageTypeProvider"/>`,
    `<codeInsight.gotoSuper language="" order="first" implementationClass="${GOTO_SUPER_CLASS}"/>`
  ]);
});

test("completion tells the host how long the list waits, 150 ms unless the provider says", async () => {
  async function timeoutOf(options: Readonly<Record<string, unknown>>) {
    const { hostProperties } = await plan({
      kind: bindKind(completionKind),
      name: "words",
      options: {
        filePatterns: ["*.md"],
        run,
        ...options
      }
    });
    return JSON.parse(hostProperties[COMPLETION_PROPERTY] ?? "")[0].timeoutMs;
  }

  assert.equal(await timeoutOf({}), 150);
  assert.equal(await timeoutOf({ timeoutMs: 400 }), 400);
  await assert.rejects(timeoutOf({ timeoutMs: 60_000 }), /timeoutMs/u);
});

test("several providers of a kind share one feature and one property", () => {
  const { entryModule, hostProperties } = bindKind(hoverKind).contribute([
    {
      name: "a",
      file: "/app/a.hover.ts",
      filePatterns: ["*.md"]
    },
    {
      name: "b",
      file: "/app/b.hover.ts",
      filePatterns: ["*.ts"]
    }
  ]);
  assert.deepEqual(entryModule.features, ['hoverFeature({ "a": hover0, "b": hover1 })']);
  assert.deepEqual(
    JSON.parse(hostProperties[HOVER_PROPERTY] ?? "").map((spec: { provider: string }) => spec.provider),
    ["a", "b"]
  );
  assert.deepEqual(Object.keys(bindKind(inlaysKind).contribute([]).hostProperties), []);
  assert.ok(![INLAYS_PROPERTY, REFERENCES_PROPERTY].includes(HOVER_PROPERTY));
});

test("completion opens the list on the trigger characters a provider names, and hooks typing only then", async () => {
  const { pluginXml, hostProperties } = await plan({
    kind: bindKind(completionKind),
    name: "words",
    options: {
      filePatterns: ["*.md"],
      run,
      triggerCharacters: ['"', ":"]
    }
  });
  assert.ok(
    (pluginXml.extensions ?? []).includes(`<typedHandler implementation="${COMPLETION_TYPED_HANDLER_CLASS}"/>`)
  );
  assert.equal(JSON.parse(hostProperties[COMPLETION_PROPERTY] ?? "")[0].triggerCharacters, '":');
});

test("a references provider with isCssUsage adds the CSS usages provider, its dependency and its compile plugin", async () => {
  const planned = await plan({
    kind: bindKind(referencesKind),
    name: "classes",
    options: {
      filePatterns: ["*.svelte"],
      isCssUsage: true,
      run
    }
  });
  assert.deepEqual(planned.bundledPlugins, ["com.intellij.css"]);
  assert.deepEqual(planned.pluginXml.dependencies, ["com.intellij.css"]);
  assert.match(
    planned.pluginXml.extensions?.join("\n") ?? "",
    new RegExp(`css[.]classOrIdUsagesProvider implementation="${CSS_USAGES_PROVIDER_CLASS}"`, "u")
  );
});

test("without isCssUsage the plugin needs nothing of the CSS plugin", async () => {
  const planned = await plan({
    kind: bindKind(referencesKind),
    name: "links",
    options: {
      filePatterns: ["*.md"],
      run
    }
  });
  assert.deepEqual(planned.bundledPlugins, []);
  assert.deepEqual(planned.pluginXml.dependencies, []);
  assert.doesNotMatch(planned.pluginXml.extensions?.join("\n") ?? "", /classOrIdUsagesProvider/u);
});

test("intentions register the host's intention action and list their providers", async () => {
  const planned = await plan({
    kind: bindKind(intentionsKind),
    name: "notes",
    options: {
      filePatterns: ["*.md"],
      run
    }
  });
  assert.deepEqual(planned.pluginXml.extensions, [
    "<intentionAction>",
    `  <className>${INTENTION_ACTION_CLASS}</className>`,
    "  <category>intellij-svelte</category>",
    "</intentionAction>"
  ]);
  assert.equal(INTENTIONS_PROPERTY, "intentions");
});

test("filePatterns may exclude files with a leading bang, but needs one pattern that includes", () => {
  assert.equal(filePatternsSchema.safeParse(["*.{svelte,ts,js}", "!*.d.ts", "!*.svelte.ts"]).success, true);
  assert.equal(filePatternsSchema.safeParse(["!*.d.ts"]).success, false);
  assert.equal(filePatternsSchema.safeParse(["src/**/*.ts", "!**/node_modules/**"]).success, true);
  assert.equal(filePatternsSchema.safeParse(["/src/*.ts"]).success, false);
});
