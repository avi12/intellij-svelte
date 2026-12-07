// The names the hand-written documents say a subpath exports, so a test can hold each to what it does export.

const PACKAGE = String.raw`intellij-svelte(?:/[a-z0-9/-]+)?`;
const IMPORT = new RegExp(
  String.raw`import\s+(?:type\s+)?\{(?<names>[^}]*)\}\s*from\s+["'](?<specifier>${PACKAGE})["']`,
  "gu"
);
/** "`defineSettings` from `intellij-svelte/settings`" */
const MENTION = new RegExp(
  String.raw`\x60(?<name>[A-Za-z]\w*)(?:\([^\x60]*\))?\x60\s+from\s+\x60(?<specifier>${PACKAGE})\x60`,
  "gu"
);
/** "From `intellij-svelte/ide`:" and the table under it, whose first column starts with the name. */
const TABLE = new RegExp(String.raw`^From \x60(?<specifier>${PACKAGE})\x60:\n\n(?<rows>(?:\|.*\n)+)`, "gmu");
const ROW_NAME = /^\|\s*`(?<name>[A-Za-z]\w*)/gmu;

/** One name a document says a subpath exports. */
export interface DocumentedName {
  specifier: string;
  name: string;
}

function importedNames(list: string) {
  return list
    .split(",")
    .map(
      item =>
        item
          .trim()
          .replace(/^type\s+/u, "")
          .split(/\s+as\s+/u)[0] ?? ""
    )
    .filter(name => /^\w+$/u.test(name));
}

/**
 * Every name a markdown document imports, mentions or lists as coming from a subpath of the package.
 *
 * @example
 * documentedNames('From `intellij-svelte/ide`:\n\n| `readEditor()` | the editor |\n');
 */
export function documentedNames(markdown: string) {
  const text = markdown.replaceAll("\r\n", "\n");
  const imported = [...text.matchAll(IMPORT)].flatMap(({ groups }) =>
    importedNames(groups?.["names"] ?? "").map(name => ({
      specifier: groups?.["specifier"] ?? "",
      name
    }))
  );
  const mentioned = [...text.matchAll(MENTION)].map(({ groups }) => ({
    specifier: groups?.["specifier"] ?? "",
    name: groups?.["name"] ?? ""
  }));
  const listed = [...text.matchAll(TABLE)].flatMap(({ groups }) =>
    [...(groups?.["rows"] ?? "").matchAll(ROW_NAME)].map(row => ({
      specifier: groups?.["specifier"] ?? "",
      name: row.groups?.["name"] ?? ""
    }))
  );
  return [...imported, ...mentioned, ...listed] satisfies DocumentedName[];
}
