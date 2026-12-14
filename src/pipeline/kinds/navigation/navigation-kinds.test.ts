import assert from "node:assert/strict";
import { test } from "node:test";

import { configSchema } from "#src/entrypoints/options.js";
import type { ExtensionPoint } from "#src/metadata/model.js";
import { SEARCH_EVERYWHERE_MODULES } from "#src/pipeline/host/host-contract.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKind } from "#src/pipeline/kinds/definition.js";
import { COLOR_MARKER_CLASS, COLORS_PROPERTY, colorsKind } from "#src/pipeline/kinds/language/insight/colors.js";
import { generatedClass } from "#src/shims/kotlin.js";
import { splitForDevelopment } from "#src/toolchain/descriptor/descriptor.js";

import { NAVIGATION_KINDS } from "./navigation-kinds.ts";
import { SEARCH_PROPERTY, searchKind } from "./search.ts";
import {
  BREADCRUMB_LANGUAGES_CLASS,
  BREADCRUMBS_CLASS,
  STRUCTURE_FACTORY_CLASS,
  STRUCTURE_PROPERTY,
  structureKind
} from "./structure.ts";
import {
  GOTO_CLASS_CONTRIBUTOR_CLASS,
  GOTO_FILE_CONTRIBUTOR_CLASS,
  GOTO_SYMBOL_CONTRIBUTOR_CLASS,
  SYMBOLS_PROPERTY,
  symbolsKind
} from "./symbols.ts";

const GENERATED = generatedClass("").slice(0, -1);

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

function plan({
  kind,
  options,
  names = ["notes"]
}: {
  kind: EntrypointKind;
  options: Readonly<Record<string, unknown>>;
  names?: readonly string[];
}) {
  return kind.plan({
    entrypoints: names.map(name => ({
      kind: kind.kind,
      name,
      file: `/app/entrypoints/${name}.${kind.kind}.ts`
    })),
    config: CONFIG,
    exportsOf: async () => ({ [kind.kind]: options })
  });
}

const OPTIONS: ReadonlyMap<string, Readonly<Record<string, unknown>>> = new Map([
  [
    structureKind.kind,
    {
      filePatterns: ["*.md"],
      run
    }
  ],
  [
    colorsKind.kind,
    {
      filePatterns: ["*.md"],
      run
    }
  ],
  [symbolsKind.kind, { run }],
  [searchKind.kind, { run }]
]);

/** The points these kinds register, all of which WebStorm 263 declares dynamic. */
const POINTS = new Map(
  [
    "lang.psiStructureViewFactory",
    "fileBreadcrumbsCollector",
    "breadcrumbsInfoProvider",
    "codeInsight.lineMarkerProvider",
    "gotoClassContributor",
    "gotoSymbolContributor",
    "gotoFileContributor",
    "searchEverywhere.itemsProviderFactory",
    "searchEverywhere.tabFactory"
  ].map(short => {
    const point: ExtensionPoint = {
      name: `com.intellij.${short}`,
      area: "application",
      isDynamic: true,
      declaringPlugin: "com.intellij",
      kind: "interface",
      attributes: [],
      apiStatus: [],
      uses: 0
    };
    return [point.name, point];
  })
);

function descriptorOf(extensions: readonly string[]) {
  return `<idea-plugin>\n  <id>com.example</id>\n  <extensions defaultExtensionNs="com.intellij">\n${extensions.join("\n")}\n  </extensions>\n</idea-plugin>\n`;
}

test("each kind is named by its file and registers its own host classes", async () => {
  assert.deepEqual(
    NAVIGATION_KINDS.map(kind => kind.kind),
    ["structure", "colors", "symbols", "search"]
  );
  const expected = new Map([
    ["structure", [STRUCTURE_FACTORY_CLASS, BREADCRUMBS_CLASS, BREADCRUMB_LANGUAGES_CLASS]],
    ["colors", [COLOR_MARKER_CLASS]],
    ["symbols", [GOTO_CLASS_CONTRIBUTOR_CLASS, GOTO_SYMBOL_CONTRIBUTOR_CLASS, GOTO_FILE_CONTRIBUTOR_CLASS]],
    ["search", ["generated.NotesSearchItemsProviderFactory", "generated.NotesSearchTabFactory"]]
  ]);
  const properties = new Map([
    ["structure", STRUCTURE_PROPERTY],
    ["colors", COLORS_PROPERTY],
    ["symbols", SYMBOLS_PROPERTY],
    ["search", SEARCH_PROPERTY]
  ]);
  for (const kind of NAVIGATION_KINDS) {
    const { pluginXml, entryModule, hostProperties } = await plan({
      kind,
      options: OPTIONS.get(kind.kind) ?? {}
    });
    const xml = (pluginXml.extensions ?? []).join("\n");
    for (const className of expected.get(kind.kind) ?? []) {
      assert.ok(xml.includes(className), `${kind.kind}: ${className}`);
    }

    assert.ok(entryModule.features?.[0]?.startsWith(`${kind.kind}Feature(`), kind.kind);
    assert.ok(hostProperties?.[properties.get(kind.kind) ?? ""]?.includes('"provider":"notes"'), kind.kind);
  }
});

test("a plugin with none of these entrypoints gets nothing, so removing the last file removes everything", async () => {
  for (const kind of NAVIGATION_KINDS) {
    const planned = await plan({
      kind,
      options: {},
      names: []
    });
    assert.deepEqual(planned.pluginXml.extensions, [], kind.kind);
    assert.deepEqual(planned.entryModule, {}, kind.kind);
    assert.deepEqual(planned.hostProperties, {}, kind.kind);
  }
});

test("dev: adding or removing an entrypoint registers or unregisters its extensions in the running IDE", async () => {
  for (const kind of NAVIGATION_KINDS) {
    const { pluginXml } = await plan({
      kind,
      options: OPTIONS.get(kind.kind) ?? {}
    });
    const { contributions } = splitForDevelopment({
      pluginXml: descriptorOf(pluginXml.extensions ?? []),
      facts: {
        pointOf: name => POINTS.get(name),
        topicOf: () => undefined
      }
    });
    assert.ok(contributions.length > 0, kind.kind);
    assert.deepEqual(
      contributions.filter(contribution => contribution.isStatic),
      [],
      kind.kind
    );
  }
});

test("dev: an edit of the files or the title changes only the settings, which the host reads again", async () => {
  const edits = [
    {
      kind: bindKind(structureKind),
      before: {
        filePatterns: ["*.md"],
        run
      },
      after: {
        filePatterns: ["*.txt"],
        run
      }
    },
    {
      kind: bindKind(colorsKind),
      before: {
        filePatterns: ["*.md"],
        run
      },
      after: {
        filePatterns: ["*.txt"],
        run
      }
    },
    {
      kind: bindKind(searchKind),
      before: {
        run
      },
      after: {
        title: "Docs",
        run
      }
    }
  ];
  for (const { kind, before, after } of edits) {
    const first = await plan({
      kind,
      options: before
    });
    const second = await plan({
      kind,
      options: after
    });
    assert.deepEqual(second.pluginXml, first.pluginXml, kind.kind);
    assert.notDeepEqual(second.hostProperties, first.hostProperties, kind.kind);
  }
});

test("a structure provider's languages are what the Structure tool window finds it by, plain text by default", async () => {
  const kind = bindKind(structureKind);
  const unnamed = await plan({
    kind,
    options: {
      filePatterns: ["*.toy"],
      run
    }
  });
  const markdown = await plan({
    kind,
    options: {
      filePatterns: ["*.md"],
      languages: ["Markdown"],
      run
    }
  });
  assert.match((unnamed.pluginXml.extensions ?? []).join("\n"), /language="TEXT"[^\n]*\n[^\n]*language="textmate"/u);
  assert.match((markdown.pluginXml.extensions ?? []).join("\n"), /language="Markdown"/u);
});

test("a search tab is titled by its file, and each search entrypoint is a tab of its own", async () => {
  const kind = bindKind(searchKind);
  const { hostProperties } = await plan({
    kind,
    options: {
      run
    },
    names: ["api-docs"]
  });
  assert.match(hostProperties?.[kind.kind] ?? "", /"title":"Api docs"/u);
  const two = await plan({
    kind,
    options: {
      run
    },
    names: ["docs", "tickets"]
  });
  // Search Everywhere's classes have loaders of their own, which only a module dependency reaches
  assert.deepEqual(two.pluginXml.modules, SEARCH_EVERYWHERE_MODULES);
  const xml = (two.pluginXml.extensions ?? []).join("\n");
  for (const tab of ["Docs", "Tickets"]) {
    assert.ok(
      xml.includes(
        `<searchEverywhere.itemsProviderFactory implementation="${GENERATED}.${tab}SearchItemsProviderFactory"/>`
      ),
      tab
    );
    assert.ok(xml.includes(`<searchEverywhere.tabFactory implementation="${GENERATED}.${tab}SearchTabFactory"/>`), tab);
  }

  const classes = Object.entries(two.hostFiles);
  assert.equal(classes.length, 4);
  const tickets = classes.find(([path]) => path.endsWith("TicketsSearchTabFactory.kt"))?.[1];
  assert.ok(tickets && "content" in tickets);
  assert.ok(tickets.content.includes('class TicketsSearchTabFactory : HostSearchTabFactory("tickets")'));
});
