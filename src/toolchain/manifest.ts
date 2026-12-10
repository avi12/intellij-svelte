import { z } from "zod";

import type { Declarative, ExtensionPointDeclaration, Resources } from "#src/manifest/declarative.js";
import { type PlannedFile, plannedFileSchema } from "#src/manifest/files.js";

import { runStep, toolchain } from "./addon.ts";

const rootAttributesSchema = z.strictObject({
  url: z.string().optional(),
  "require-restart": z.string().optional()
});
const renderedSchema = z.strictObject({
  rootAttributes: rootAttributesSchema,
  lines: z.array(z.string()),
  files: z.array(plannedFileSchema)
});
const declaredSchema = renderedSchema.extend({ bundledPlugins: z.array(z.string()) });

/** What `languages` adds to a build, as `planLanguages` plans it. */
interface LanguagesPlan {
  readonly lines: readonly string[];
  readonly files: readonly PlannedFile[];
  readonly bundledPlugins: readonly string[];
}

/**
 * Renders the checked `declarative` of the config.
 *
 * @returns The attributes of `<idea-plugin>`, its extra children and the optional dependencies' descriptors.
 * @example
 *   const { lines } = renderDeclarative(declarativeSchema.parse({ url: "https://example.com" }));
 */
export function renderDeclarative(declarative: Declarative) {
  return runStep({
    step: toolchain().renderDeclarative,
    input: declarative,
    schema: renderedSchema
  });
}

/**
 * Plans the copy of `resources` into the plugin's resources (themes, colour schemes, keymaps, live and file templates,
 * bundles, icons).
 *
 * @param options - The checked `resources` of the config and the project folder their `from` is relative to.
 * @returns The copies.
 * @throws {Error} Naming the entry whose file is missing, or whose target leaves the resources, repeats another or is
 *   the descriptor the build writes.
 * @example
 *   const files = planResources({ resources: ["themes"], root });
 */
export function planResources(input: { resources: Resources; root: string }) {
  return runStep({
    step: toolchain().planResources,
    input,
    schema: z.array(plannedFileSchema)
  });
}

/**
 * Joins `declarative`, `resources`, the entrypoints' extension points and what `languages` planned into everything
 * the build adds.
 *
 * @throws {Error} When an extension point is both an entrypoint and in `declarative.extensionPoints`.
 * @example
 *   const declared = planDeclaredFiles({ declarative: {}, resources: [], root, languages });
 */
export function planDeclaredFiles({
  declarative,
  resources,
  root,
  languages: { lines, files, bundledPlugins },
  entrypointPoints = []
}: {
  declarative: Declarative;
  resources: Resources;
  root: string;
  languages: LanguagesPlan;
  /** The extension points the `.point.ts` entrypoints declare, rendered beside `declarative.extensionPoints`. */
  entrypointPoints?: readonly ExtensionPointDeclaration[];
}) {
  return runStep({
    step: toolchain().planDeclared,
    input: {
      declarative,
      resources,
      root,
      languages: {
        lines,
        files,
        bundledPlugins
      },
      entrypointPoints
    },
    schema: declaredSchema
  });
}
