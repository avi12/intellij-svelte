import { z } from "zod";

import type { PluginFeature, PluginFeatureContext } from "#src/app/feature.js";
import { beforeRunFeature } from "#src/app/features/execution/before-run.js";
import { consoleLinksFeature } from "#src/app/features/execution/console-links.js";
import { testFilesFeature } from "#src/app/features/execution/tests/test-files.js";
import { runAnythingFeature } from "#src/app/features/execution/tools/run-anything.js";
import { servicesFeature } from "#src/app/features/execution/tools/services.js";
import { codeVisionFeature } from "#src/app/features/language/code-vision.js";
import { completionFeature } from "#src/app/features/language/completion/completion.js";
import { inlineCompletionFeature } from "#src/app/features/language/completion/inline-completion.js";
import { diagnosticsFeature } from "#src/app/features/language/diagnostics.js";
import { editorActionsFeature } from "#src/app/features/language/editing/editor-actions.js";
import { formatterFeature } from "#src/app/features/language/editing/formatter.js";
import { postfixFeature } from "#src/app/features/language/editing/postfix.js";
import { refactoringFeature } from "#src/app/features/language/editing/refactoring.js";
import { renameFeature } from "#src/app/features/language/editing/rename.js";
import { surroundFeature } from "#src/app/features/language/editing/surround.js";
import { templateFunctionsFeature } from "#src/app/features/language/editing/template-functions.js";
import { typingFeature } from "#src/app/features/language/editing/typing.js";
import { hierarchyFeature } from "#src/app/features/language/hierarchy.js";
import { highlightingFeature } from "#src/app/features/language/highlighting.js";
import { hoverFeature } from "#src/app/features/language/hover.js";
import { intentionsFeature } from "#src/app/features/language/intentions.js";
import { bannerFeature } from "#src/app/features/language/markers/banner.js";
import { colorsFeature } from "#src/app/features/language/markers/colors.js";
import { iconProviderFeature } from "#src/app/features/language/markers/file-icons.js";
import { foldingFeature } from "#src/app/features/language/markers/folding.js";
import { gutterTextFeature } from "#src/app/features/language/markers/gutter-text.js";
import { inlaysFeature } from "#src/app/features/language/markers/inlays.js";
import { markersFeature } from "#src/app/features/language/markers/line-markers.js";
import { previewsFeature } from "#src/app/features/language/markers/previews.js";
import { referencesFeature } from "#src/app/features/language/references.js";
import { signatureHelpFeature } from "#src/app/features/language/signature-help.js";
import { spellingFeature } from "#src/app/features/language/spelling.js";
import { searchFeature } from "#src/app/features/navigation/search.js";
import { structureFeature } from "#src/app/features/navigation/structure.js";
import { symbolsFeature } from "#src/app/features/navigation/symbols.js";
import { treeFeature } from "#src/app/features/navigation/tree.js";
import { buildSystemFeature } from "#src/app/features/project/build-system/build-system.js";
import { logColumnFeature } from "#src/app/features/project/vcs/log-column.js";
import { vcsFeature } from "#src/app/features/project/vcs/vcs.js";
import { refreshProviders } from "#src/ide/project/framework/providers.js";
import { renamedSuffix } from "#src/migrations/table.js";
import { fedProviderName } from "#src/pipeline/kinds/definition.js";
import { writtenExport } from "#src/pipeline/kinds/export-form.js";
import { FEEDING_KINDS } from "#src/pipeline/kinds/feeding-kinds.js";
import { vcsOptionsSchema } from "#src/pipeline/kinds/project/vcs.js";
import { BUILD_SYSTEM_EXPORT } from "#src/protocol/areas/project/build-system.js";

// Under `dev` the providers of the language kinds are not part of the entry: a
// module that accepts its own updates imports them all by a glob, so adding,
// editing or removing one re-runs only that module, and these tables, which
// the attached features read for every question, are filled again.

const PROVIDER_FILE = /\/(?<name>[\w-]+)\.(?<kind>[a-z-]+)(?:\.[jt]s|\/index\.[jt]s)$/u;

const providerSchema = z.looseObject({
  run: z.custom<(input: never) => unknown>(value => typeof value === "function", "run is not a function")
});
/** A postfix entrypoint has no `run` of its own: each of its templates has one. */
const templatesSchema = z.looseObject({ templates: z.record(z.string(), providerSchema) });

const treeSchema = z.union([providerSchema, z.looseObject({ children: providerSchema.shape.run })]);
const columnSchema = z.looseObject({ values: providerSchema.shape.run });
const testFilesSchema = z.looseObject({
  findTests: providerSchema.shape.run.optional(),
  findSubject: providerSchema.shape.run.optional(),
  createTest: providerSchema.shape.run.optional()
});
const servicesSchema = z.looseObject({ items: providerSchema.shape.run });
const previewsShape = z.looseObject({ find: providerSchema.shape.run });
const buildSystemSchema = z.looseObject({
  resolve: providerSchema.shape.run,
  run: providerSchema.shape.run.optional()
});

function table<Options>({
  feature,
  shape = providerSchema,
  exportName,
  isData
}: {
  feature: (providers: Readonly<Record<string, Options>>) => PluginFeature;
  shape?: z.ZodType;
  /** What the files exported before `export default`, when it is not their second extension. */
  exportName?: string;
  /** Whether an export is only data the host reads itself, with nothing to run here. */
  isData?: (exported: unknown) => boolean;
}) {
  const providers: Record<string, Options> = {};
  function isShaped(value: unknown) {
    return shape.safeParse(value).success;
  }
  const optionsSchema = z.custom<Options>(isShaped, "a run function is missing");
  return {
    exportName,
    feature: feature(providers),
    clear() {
      for (const name of Object.keys(providers)) {
        delete providers[name];
      }
    },
    add(name: string, options: unknown) {
      if (isData?.(options) === true) {
        return;
      }

      providers[name] = optionsSchema.parse(options);
    }
  };
}

/** One table per language kind, under the name of its files' second extension, which is mostly what they export. */
const TABLES = {
  diagnostics: table({ feature: diagnosticsFeature }),
  highlighting: table({ feature: highlightingFeature }),
  "inlay-hints": table({
    feature: inlaysFeature,
    exportName: "inlays"
  }),
  previews: table({
    feature: previewsFeature,
    shape: previewsShape
  }),
  completion: table({ feature: completionFeature }),
  "inline-completion": table({
    feature: inlineCompletionFeature,
    exportName: "inlineCompletion"
  }),
  hover: table({ feature: hoverFeature }),
  references: table({ feature: referencesFeature }),
  spelling: table({
    feature: spellingFeature,
    isData: options => providerSchema.safeParse(options).success === false
  }),
  "code-actions": table({
    feature: intentionsFeature,
    exportName: "intentions"
  }),
  "signature-help": table({
    feature: signatureHelpFeature,
    exportName: "signatureHelp"
  }),
  "code-lens": table({
    feature: codeVisionFeature,
    exportName: "codeVision"
  }),
  "terminal-links": table({
    feature: consoleLinksFeature,
    exportName: "consoleLinks"
  }),
  "before-run": table({
    feature: beforeRunFeature,
    exportName: "beforeRun"
  }),
  tests: table({
    feature: testFilesFeature,
    shape: testFilesSchema
  }),
  "run-anything": table({
    feature: runAnythingFeature,
    exportName: "runAnything"
  }),
  services: table({
    feature: servicesFeature,
    shape: servicesSchema
  }),
  folding: table({ feature: foldingFeature }),
  markers: table({ feature: markersFeature }),
  "gutter-text": table({
    feature: gutterTextFeature,
    exportName: "gutterText"
  }),
  banner: table({ feature: bannerFeature }),
  postfix: table({
    feature: postfixFeature,
    shape: templatesSchema
  }),
  surround: table({
    feature: surroundFeature,
    shape: z.looseObject({
      templates: templatesSchema.shape.templates.optional(),
      components: providerSchema.shape.run.optional()
    })
  }),
  "template-functions": table({
    feature: templateFunctionsFeature,
    shape: z.looseObject({ functions: templatesSchema.shape.templates }),
    exportName: "templateFunctions"
  }),
  hierarchy: table({
    feature: hierarchyFeature,
    shape: z.looseObject({ prepare: providerSchema.shape.run })
  }),
  rename: table({ feature: renameFeature }),
  refactoring: table({ feature: refactoringFeature }),
  formatter: table({ feature: formatterFeature }),
  colors: table({ feature: colorsFeature }),
  structure: table({ feature: structureFeature }),
  symbols: table({ feature: symbolsFeature }),
  search: table({ feature: searchFeature }),
  "file-decorations": table({
    feature: treeFeature,
    exportName: "tree",
    shape: treeSchema
  }),
  "build-system": table({
    feature: buildSystemFeature,
    shape: buildSystemSchema,
    exportName: BUILD_SYSTEM_EXPORT
  }),
  "vcs-log-column": table({
    feature: logColumnFeature,
    exportName: "column",
    shape: columnSchema
  }),
  vcs: table({
    feature: vcsFeature,
    shape: vcsOptionsSchema
  }),
  "editor-actions": table({
    feature: editorActionsFeature,
    exportName: "editorActions",
    shape: z.looseObject({ filePatterns: z.array(z.string()) })
  }),
  typing: table({
    feature: typingFeature,
    // Rules without an `onTyped` are the host's alone
    shape: z.looseObject({})
  }),
  "file-icons": table({
    feature: iconProviderFeature,
    exportName: "icons",
    isData: exported => exported !== undefined && !providerSchema.safeParse(exported).success
  })
};

/** The kinds whose one file is a provider of other kinds: the export, and the member of it each fed kind reads. */
/** Where a feeding kind's files keep the options of each kind they feed. */
interface Feeding {
  exportName: string;
  feeds: Readonly<Record<string, string>>;
}

const FEEDING: ReadonlyMap<string, Feeding> = new Map(
  FEEDING_KINDS.map(({ kind, exportName, feeds }) => [
    kind,
    {
      exportName,
      feeds
    }
  ])
);

/** The kinds `dev` swaps providers of; a test holds it to the language kinds. */
export const DEVELOPMENT_PROVIDER_KINDS: readonly string[] = [...Object.keys(TABLES), ...FEEDING.keys()];

function isKind(kind: string): kind is keyof typeof TABLES {
  return Object.hasOwn(TABLES, kind);
}

function addProvider({ kind, name, options, file }: { kind: string; name: string; options: unknown; file: string }) {
  if (!isKind(kind)) {
    return;
  }

  try {
    TABLES[kind].add(name, options);
  } catch (error) {
    console.error(`${file}: export default what define*() returns (${String(error)})`);
  }
}

// A feeding file is a provider of each kind it feeds, under the name the build gives it
function feedingProviders({
  kind,
  name,
  file,
  exports = {}
}: {
  kind: string;
  name: string;
  file: string;
  exports: Readonly<Record<string, unknown>> | undefined;
}) {
  const feeding = FEEDING.get(kind);
  if (feeding === undefined) {
    return [];
  }

  const exported = z.record(z.string(), z.unknown()).safeParse(
    exports[
      writtenExport({
        file,
        names: new Set(Object.keys(exports)),
        oldExport: feeding.exportName
      })
    ]
  ).data;
  return Object.entries(feeding.feeds).map(([fed, member]) => ({
    kind: fed,
    name: fedProviderName({
      name,
      kind
    }),
    options: exported?.[member]
  }));
}

/**
 * Replaces the providers of every language kind with those of the entrypoint files as they are now, and has the IDE
 * ask again. The generated `providers.js` calls it as it runs, and again after each edit.
 *
 * @param modules - The entrypoint modules by their path, as `import.meta.glob` gives them.
 * @example
 * provideInDevelopment(import.meta.glob("../entrypoints/*.folding.ts", { eager: true }));
 */
export function provideInDevelopment(modules: Readonly<Record<string, unknown>>) {
  for (const found of Object.values(TABLES)) {
    found.clear();
  }

  for (const [file, module] of Object.entries(modules)) {
    const { name, kind: suffix } = PROVIDER_FILE.exec(file)?.groups ?? {};
    if (name === undefined || suffix === undefined) {
      continue;
    }

    // A file of an old suffix (`x.inlay-hints.ts`) is read as the new one for one minor version
    const kind = renamedSuffix(suffix) ?? suffix;
    const exports = z.record(z.string(), z.unknown()).safeParse(module).data ?? {};
    const own = isKind(kind)
      ? [
          {
            kind,
            name,
            options:
              exports[
                writtenExport({
                  file,
                  names: new Set(Object.keys(exports)),
                  oldExport: TABLES[kind].exportName ?? kind
                })
              ]
          }
        ]
      : [];
    for (const provider of [
      ...own,
      ...feedingProviders({
        kind,
        name,
        file,
        exports
      })
    ]) {
      addProvider({
        ...provider,
        file
      });
    }
  }

  void refreshProviders();
}

/**
 * The one feature of a development run that answers for every language kind, with whatever providers there are.
 *
 * @example
 * runPluginInDevelopment({ features: [providersInDevelopment] });
 * @param context - What `runPlugin` gives a feature.
 * @returns What takes the handlers away again.
 */
export function providersInDevelopment(context: PluginFeatureContext) {
  const stops = Object.values(TABLES).map(({ feature }) => feature(context));
  return () => {
    for (const stop of stops) {
      stop?.();
    }
  };
}
