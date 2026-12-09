// A new entrypoint kind: its module, its line in `KINDS` and its `define*` helper.
import { create, insert } from "./edit.ts";
import type { Spellings } from "./names.ts";

export function scaffoldKind({ root, group, names }: { root: string; group: string; names: Spellings }) {
  const { kebab, pascal, camel } = names;
  const specifier = `${group}/${kebab}`;
  create({
    root,
    file: `src/pipeline/kinds/${specifier}.ts`,
    text: `import { z } from "zod";

import { moduleSpecifier } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";

const ${camel}Schema = z.strictObject({ title: z.string().optional() });

/** What \`<name>.${kebab}.ts\` exports. */
export type ${pascal}Options = z.input<typeof ${camel}Schema>;

const EXPORT_NAME = "${camel}";

/** \`<name>.${kebab}.ts\`. */
export const ${camel}Kind = {
  kind: "${camel}",
  pattern: /^(?<name>.+)\\.${kebab}$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: ${camel}Schema,
  plan: ({ entrypoint: { file } }) => file,
  entryModule: files => ({
    imports: files.map((file, i) => \`import { \${EXPORT_NAME} as ${camel}\${i} } from \${moduleSpecifier(file)};\`)
  })
} satisfies EntrypointKindDefinition<typeof ${camel}Schema, string>;
`
  });
  insert({
    root,
    file: "src/pipeline/kinds/kinds.ts",
    insertions: [
      {
        anchor: /^import /mu,
        replacement: `import { ${camel}Kind } from "./${specifier}.ts";\nimport `
      },
      {
        anchor: /\n\];/u,
        replacement: `,\n  bindKind(${camel}Kind)\n];`
      }
    ]
  });
  insert({
    root,
    file: "src/entrypoints/define/define.ts",
    insertions: [
      {
        anchor: /^import /mu,
        replacement: `import type { ${pascal}Options } from "#src/pipeline/kinds/${specifier}.js";\nimport `
      },
      {
        anchor: /\n$/u,
        replacement: `
/**
 * The options of \`<name>.${kebab}.ts\`.
 *
 * @example
 *   export const ${camel} = define${pascal}({ title: "Example" });
 */
export function define${pascal}(options: ${pascal}Options) {
  return options;
}
`
      }
    ]
  });
  insert({
    root,
    file: "src/entrypoints/index.ts",
    insertions: [
      {
        anchor: /( {2}defineBackground,\n)/u,
        replacement: `$1  define${pascal},\n`
      },
      {
        anchor: /^export /mu,
        replacement: `export type { ${pascal}Options } from "#src/pipeline/kinds/${specifier}.js";\nexport `
      }
    ]
  });
  return `Kind "${kebab}" is wired. Left: its options, plan, pluginXml and entryModule definition, a case in
src/pipeline/kinds/kinds.test.ts, its host class and how an edit applies live, then bun run build && bun run gen:api`;
}
