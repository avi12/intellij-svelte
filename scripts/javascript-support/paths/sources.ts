import { transformSync } from "rolldown/utils";

import type { SyntaxFeature } from "#scripts/javascript-support/syntax/feature.ts";
import { SYNTAX } from "#scripts/javascript-support/syntax/table.ts";

/** The kinds of file a plugin's code is in, by how the name ends: no two share what goes before the extension. */
export const SourceKind = {
  TYPESCRIPT: "-script.ts",
  JAVASCRIPT: ".js",
  RUNES_TYPESCRIPT: "-rune.svelte.ts",
  RUNES_JAVASCRIPT: "-runes.svelte.js",
  COMPONENT_TYPESCRIPT: "-typed.svelte",
  COMPONENT_JAVASCRIPT: "-plain.svelte"
} as const;

type Kind = (typeof SourceKind)[keyof typeof SourceKind];

/** The part of a component that runs once, when it is imported. */
export const MODULE_PLACE = "module";
/** Where the code of a component is. */
const PLACES = [MODULE_PLACE, "script", "markup"];

/** The kinds that are drawn, and those with types. */
export const COMPONENTS: ReadonlySet<Kind> = new Set([
  SourceKind.COMPONENT_TYPESCRIPT,
  SourceKind.COMPONENT_JAVASCRIPT
]);
export const TYPED: ReadonlySet<Kind> = new Set([
  SourceKind.TYPESCRIPT,
  SourceKind.RUNES_TYPESCRIPT,
  SourceKind.COMPONENT_TYPESCRIPT
]);

/** A source of the project: one feature in one kind of file. */
export interface Source {
  readonly feature: SyntaxFeature;
  readonly kind: Kind;
  readonly file: string;
  /** What each part of the file reports itself as. */
  readonly keys: readonly string[];
  readonly text: (version: number) => string;
}

function run(body: string) {
  return `async () => {\n${body}\n}`;
}

function report({ key, version, code }: { key: string; version: number; code: string }) {
  return `globalThis.report(${JSON.stringify(key)}, ${version}, ${code});`;
}

function moduleText({ feature, key, version }: { feature: SyntaxFeature; key: string; version: number }) {
  return [
    `${feature.first ?? ""}${feature.top ?? ""}`,
    report({
      key,
      version,
      code: run(feature.body)
    }),
    "import.meta.hot?.accept();",
    "export {};",
    ""
  ].join("\n");
}

/** The parts of a component, each of which its own parser of Svelte reads. */
function componentParts({ feature, name, version }: { feature: SyntaxFeature; name: string; version: number }) {
  const [module, script, markup] = PLACES.map(place =>
    report({
      key: `${name}: ${place}`,
      version,
      code: run(feature.body)
    })
  );
  return {
    module: `${feature.componentTop ?? feature.top ?? ""}\n${module}\n`,
    script: `${script}\n`,
    markup: markup?.slice(0, -1) ?? ""
  };
}

function untyped(code: string) {
  const { code: javascript, errors } = transformSync("source.ts", code, {
    typescript: {
      onlyRemoveTypeImports: true
    }
  });
  if (errors.length > 0) {
    throw new Error(`${errors[0]?.message}: ${code}`);
  }

  return javascript;
}

function sourceOf({ feature, kind, index }: { feature: SyntaxFeature; kind: Kind; index: number }) {
  const file = `feature${index}${kind}`;
  const name = `${feature.title} in ${kind}`;
  const isTyped = TYPED.has(kind);
  function written(code: string) {
    return isTyped ? code : untyped(code);
  }

  const isComponent = COMPONENTS.has(kind);
  if (!isComponent) {
    const source: Source = {
      feature,
      kind,
      file,
      keys: [name],
      text: version =>
        written(
          moduleText({
            feature,
            key: name,
            version
          })
        )
    };
    return source;
  }

  const source: Source = {
    feature,
    kind,
    file,
    keys: PLACES.map(place => `${name}: ${place}`),
    text(version) {
      const parts = componentParts({
        feature,
        name,
        version
      });
      const lang = isTyped ? ' lang="ts"' : "";
      const markup = written(parts.markup).trim().replace(/;$/u, "");
      return [
        `<script module${lang}>\n${written(parts.module)}</script>`,
        `<script${lang}>\n${written(parts.script)}</script>`,
        `{String(${markup})}`,
        ""
      ].join("\n");
    }
  };
  return source;
}

/**
 * Every feature in every kind of file.
 *
 * @param options - The features, the syntax by default, and the kinds of file.
 * @returns A source for each.
 */
export function sources({
  features = Object.values(SYNTAX).flat(),
  kinds = Object.values(SourceKind)
}: {
  features?: readonly SyntaxFeature[];
  kinds?: readonly Kind[];
} = {}) {
  return features.flatMap((feature, index) =>
    kinds.map(kind =>
      sourceOf({
        feature,
        kind,
        index
      })
    )
  );
}
