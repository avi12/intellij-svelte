import { ideLink } from "#src/ide/connection.js";
import { SyntaxView } from "#src/protocol/areas/editor/syntax-tree.js";
import { SyntaxTreeMessageType } from "#src/protocol/areas/editor/syntax-tree.js";
import type { TextRange } from "#src/protocol/areas/language/document/language-document.js";

/**
 * The syntax tree the IDE parsed a file into, with the text as it is typed: a `grammar` language's rules and
 * tokens by name, and any other language's element types.
 *
 * @param path - The file, by its full path.
 * @returns The file's node, or null when there is no such file.
 * @example
 *   const tree = await readSyntaxTree(file.path);
 *   const functions = tree?.children.filter(node => node.type === "function") ?? [];
 */
export function readSyntaxTree(path: string) {
  return ideLink().sendMessage(SyntaxTreeMessageType.READ_SYNTAX_TREE, {
    path,
    view: SyntaxView.PSI
  });
}

/**
 * The IDE's language-independent tree of a Java, Kotlin or other JVM file (UAST), in the shape of
 * {@link readSyntaxTree}: nodes such as `UClass`, `UMethod` and `UCallExpression`, with their `name`.
 *
 * @param path - The file, by its full path.
 * @returns The file's node, or null for no such file or a language UAST does not cover.
 * @throws {Error} In an IDE without JVM support.
 * @example
 *   const tree = await readUastTree(file.path);
 *   const methods = tree ? querySelectorAll({ node: tree, selector: "UClass > UMethod" }) : [];
 */
export function readUastTree(path: string) {
  return ideLink().sendMessage(SyntaxTreeMessageType.READ_SYNTAX_TREE, {
    path,
    view: SyntaxView.UAST
  });
}

/** A node of {@link readSyntaxTree} and the text an edit of it writes. */
export interface NodeText {
  readonly node: TextRange;
  readonly text: string;
}

/**
 * The edit that puts `text` where a node of {@link readSyntaxTree} is, for `applyEdits`. Read the tree again after
 * applying: its offsets are those of the text it was read from.
 *
 * @param edit - A node or token of the tree, and the text that takes its place; empty removes it.
 * @returns The edit.
 * @example
 *   const name = tree?.children.find(node => node.type === "name");
 *   if (name) await applyEdits({ path, edits: [replaceNode({ node: name, text: "renamed" })] });
 */
export function replaceNode({ node: { start, end }, text }: NodeText) {
  return {
    start,
    end,
    text
  };
}

/**
 * The edit that inserts `text` right before a node of {@link readSyntaxTree}.
 *
 * @param edit - A node or token of the tree, and the text to insert.
 * @returns The edit.
 * @example
 *   const [first] = tree?.children ?? [];
 *   if (first) await applyEdits({ path, edits: [insertBeforeNode({ node: first, text: "// generated\n" })] });
 */
export function insertBeforeNode({ node: { start }, text }: NodeText) {
  return {
    start,
    end: start,
    text
  };
}

/**
 * The edit that inserts `text` right after a node of {@link readSyntaxTree}.
 *
 * @param edit - A node or token of the tree, and the text to insert.
 * @returns The edit.
 * @example
 *   const last = tree?.children.at(-1);
 *   if (last) await applyEdits({ path, edits: [insertAfterNode({ node: last, text: "\n" })] });
 */
export function insertAfterNode({ node: { end }, text }: NodeText) {
  return {
    start: end,
    end,
    text
  };
}
