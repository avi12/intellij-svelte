import { ideLink } from "#src/ide/connection.js";
import { EditorMessageType } from "#src/protocol/areas/editor/editor.js";
import { WorkspaceMessageType } from "#src/protocol/areas/editor/workspace.js";

/**
 * The name and folder of the open project.
 *
 * @example
 * const { name, basePath } = await readProjectInfo();
 * console.error(name, "lives in", basePath ?? "no folder");
 */
export function readProjectInfo() {
  return ideLink().sendMessage(EditorMessageType.READ_PROJECT_INFO);
}

/**
 * The colours of the IDE as it looks now, one for every `ThemeColorKey`: the editor's colour scheme gives
 * `background`, `foreground`, `selection`, `caret`, `lineNumber` and `gutterBackground`, the UI theme the rest.
 *
 * @example
 * const { background, accent } = await readThemeColors();
 * matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => void readThemeColors());
 *
 * @returns Each colour as `#rrggbb` (`#rrggbbaa` when it is not opaque).
 */
export function readThemeColors() {
  return ideLink().sendMessage(WorkspaceMessageType.READ_THEME_COLORS);
}

/**
 * The files a file refers to (its imports, the classes and assets it names), as the IDE's own code insight resolves
 * them. It waits for indexing; when that takes too long the answer is empty.
 *
 * @example
 * const imported = await resolveReferences("C:/app/src/main.ts");
 *
 * @param path - The absolute path of the file.
 * @returns The absolute paths of the other files it references, each once.
 */
export function resolveReferences(path: string) {
  return ideLink().sendMessage(WorkspaceMessageType.RESOLVE_REFERENCES, { path });
}

/**
 * Types keystrokes into whatever has the keyboard focus. This injects input at the level of the operating system
 * (`java.awt.Robot`): it reaches another application when the IDE is not in front, so use it for what no action
 * can do, and prefer `commands.execute`.
 *
 * @example
 * await sendKeys("control shift P");
 * await sendKeys("H", "I", "ENTER");
 *
 * @param keys - Keystrokes in the syntax of a shortcut: lower-case modifiers (`control`, `shift`, `alt`, `meta`)
 *   and an upper-case key (`A`, `F10`, `ENTER`, `SPACE`), typed in order.
 */
export function sendKeys(...keys: readonly string[]) {
  return ideLink().sendMessage(WorkspaceMessageType.SEND_KEYS, { keys: [...keys] });
}
