import path from "node:path";

import { readEditor } from "#src/ide/editor/documents/active-editor.js";
import { readProjectInfo } from "#src/ide/project/workspace/workspace.js";
import type { EditorState } from "#src/protocol/areas/editor/editor.js";

/** The active editor's selection, by lines: what a reference to it names. */
export interface EditorSelection {
  /** The file's absolute path, with forward slashes. */
  readonly path: string;
  /** The path from the project's folder (the absolute path for a file outside it), with forward slashes. */
  readonly relativePath: string;
  /** The first selected line, counted from 1. */
  readonly startLine: number;
  /** The last selected line, counted from 1: a selection that ends at the start of a line stops on the one before. */
  readonly endLine: number;
  /** The selected text; empty when nothing is selected (the lines are then the caret's). */
  readonly text: string;
}

/** Writes a reference to a selection: `selectionReference` takes one to change how it is spelled. */
export type SelectionReferenceFormat = (selection: EditorSelection) => string;

function lineAt({ text, offset }: { text: string; offset: number }) {
  let line = 1;
  for (let i = text.indexOf("\n"); i !== -1 && i < offset; i = text.indexOf("\n", i + 1)) {
    line += 1;
  }

  return line;
}

/**
 * The selection of an editor by lines, from what `readEditor` answered and the project's folder.
 *
 * @example
 *   selectionOf({ editor, basePath: "/work/app" }); // { relativePath: "src/a.ts", startLine: 4, endLine: 9, ... }
 *
 * @param options - The editor, and the folder the relative path starts from (`null` keeps the absolute path).
 * @returns The selection, or `undefined` for an editor that shows no file.
 */
export function selectionOf({ editor, basePath }: { editor: NonNullable<EditorState>; basePath: string | null }) {
  if (editor.path === null) {
    return undefined;
  }

  const filePath = editor.path.replaceAll("\\", "/");
  const relative = basePath === null ? filePath : path.posix.relative(basePath.replaceAll("\\", "/"), filePath);
  const isInside = relative !== "" && !relative.startsWith("..") && !path.posix.isAbsolute(relative);
  const startLine = lineAt({
    text: editor.text,
    offset: editor.selectionStart
  });
  const isEndingAtLineStart =
    editor.selectionEnd > editor.selectionStart && editor.text[editor.selectionEnd - 1] === "\n";
  const endLine = lineAt({
    text: editor.text,
    offset: isEndingAtLineStart ? editor.selectionEnd - 1 : editor.selectionEnd
  });
  return {
    path: filePath,
    relativePath: isInside ? relative : filePath,
    startLine,
    endLine,
    text: editor.selectedText
  } satisfies EditorSelection;
}

/**
 * The reference Claude Code and other agents read: `@src/app.ts#L4-9`, `@src/app.ts#L4` for one line, and the bare
 * `@src/app.ts` when nothing is selected.
 *
 * @example
 *   atReference({ path: "/w/src/a.ts", relativePath: "src/a.ts", startLine: 4, endLine: 9, text: "..." }); // "@src/a.ts#L4-9"
 *
 * @param selection - The selection.
 * @returns The reference.
 */
export function atReference({ relativePath, startLine, endLine, text }: EditorSelection) {
  if (text === "") {
    return `@${relativePath}`;
  }

  return startLine === endLine ? `@${relativePath}#L${startLine}` : `@${relativePath}#L${startLine}-${endLine}`;
}

/**
 * The active editor's selection by lines, with the file's path from the project's folder; `undefined` with no editor
 * open.
 *
 * @example
 *   const selection = await readSelection();
 *   console.error(selection?.relativePath, selection?.startLine, selection?.endLine);
 */
export async function readSelection() {
  const [editor, { basePath }] = await Promise.all([readEditor(), readProjectInfo()]);
  return editor === null
    ? undefined
    : selectionOf({
        editor,
        basePath
      });
}

/**
 * A reference to the active editor's selection, to hand to an agent in a terminal: `@src/app.ts#L4-9` by default, or
 * whatever `format` writes; `undefined` with no editor open.
 *
 * @example
 *   const reference = await selectionReference();
 *   if (reference) await claude.sendText(`${reference} `, { shouldExecute: false });
 *   await selectionReference({ format: ({ relativePath, startLine }) => `${relativePath}:${startLine}` });
 *
 * @param options - `format`, which writes the reference (`atReference` when left out).
 * @returns The reference.
 */
export async function selectionReference({ format = atReference }: { format?: SelectionReferenceFormat } = {}) {
  const selection = await readSelection();
  return selection === undefined ? undefined : format(selection);
}
