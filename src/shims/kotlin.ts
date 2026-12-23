import { hostClass } from "#src/pipeline/host/host-contract.js";

// Writing Kotlin source: literals escaped in one place, and files laid out
// the way ktlint wants them, so what the build generates passes the same
// checks as the host's own code.

/** The folder of the host's sources the generated classes go to, and their package. */
const GENERATED = "generated";
/** What every generated class the IDE calls implements, as the host's own do: it says that the class needs no index. */
export const HOST_EXTENSION = hostClass("extensions.HostExtension");
const ESCAPES: ReadonlyMap<string, string> = new Map([
  ["\\", "\\\\"],
  ['"', '\\"'],
  ["$", "\\$"],
  ["\n", "\\n"],
  ["\r", "\\r"],
  ["\t", "\\t"]
]);
const FIRST_PRINTABLE = " ";
const HEX = 16;
const ESCAPE_WIDTH = 4;
// ktlint's import order: everything else first, then java, javax and kotlin.
const LATE_ROOTS = ["java.", "javax.", "kotlin."];

/** The full name of a generated class, as `plugin.xml` names it. */
export function generatedClass(name: string) {
  return hostClass(`${GENERATED}.${name}`);
}

/**
 * The documentation comment of a generated class.
 *
 * @param summary - What the class is, as a sentence.
 * @returns The lines of the comment, which also says where the class comes from.
 */
export function generatedDoc(summary: string) {
  return ["/**", ` * ${summary}`, " * Generated from `languages` in intellij-svelte.config.ts; do not edit.", " */"];
}

/** A string as a Kotlin literal: quotes, backslashes, dollars and control characters escaped. */
export function kotlinString(text: string) {
  const escaped = Array.from(text, character => {
    const isControl = character < FIRST_PRINTABLE;
    const code = (character.codePointAt(0) ?? 0).toString(HEX).padStart(ESCAPE_WIDTH, "0");
    return ESCAPES.get(character) ?? (isControl ? `\\u${code}` : character);
  });
  return `"${escaped.join("")}"`;
}

/** A name as part of a Kotlin class name: `my-script` is `MyScript`. */
export function pascalCase(name: string) {
  const words = name.split(/[^A-Za-z0-9]+/u).filter(Boolean);
  const pascal = words.map(word => word.charAt(0).toUpperCase() + word.slice(1)).join("");
  return /^\d/u.test(pascal) ? `W${pascal}` : pascal;
}

/** A list of strings as a Kotlin `listOf(...)`. */
export function kotlinList(values: readonly string[]) {
  return values.length === 0 ? "emptyList()" : `listOf(${values.map(kotlinString).join(", ")})`;
}

function importRank(name: string) {
  return LATE_ROOTS.findIndex(root => name.startsWith(root));
}

/**
 * A generated Kotlin file.
 *
 * @param options - The class name (the file is named after it), what it imports and the lines of its declaration.
 * @returns Where the file goes in the host's Kotlin sources, and its text.
 */
export function kotlinFile({
  name,
  imports,
  declaration
}: {
  name: string;
  imports: readonly string[];
  declaration: readonly string[];
}) {
  const sorted = [...new Set(imports)].toSorted(
    (left, right) => importRank(left) - importRank(right) || (left < right ? -1 : 1)
  );
  return {
    path: `${generatedClass(name).replaceAll(".", "/")}.kt`,
    text: [
      `package ${hostClass(GENERATED)}`,
      "",
      ...sorted.map(imported => `import ${imported}`),
      ...(sorted.length === 0 ? [] : [""]),
      ...declaration,
      ""
    ].join("\n")
  };
}
