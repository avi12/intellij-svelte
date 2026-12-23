import { ideLink } from "#src/ide/connection.js";
import type { CapabilityWaitOptions } from "#src/ide/project/capabilities/capability-wait.js";
import { waitLimit } from "#src/ide/project/capabilities/capability-wait.js";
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
 * them, which takes the project's index. While there is none it waits for one, up to a minute unless `options` says
 * otherwise; a provider does not wait. An empty answer means the file refers to nothing: a file the IDE needs over five
 * seconds for rejects, which happens to a large one while the user types, as each edit starts it again.
 *
 * @example
 * const imported = await resolveReferences("C:/app/src/main.ts");
 * const rightNow = await resolveReferences("C:/app/src/main.ts", { timeoutMs: 0 });
 *
 * @param path - The absolute path of the file.
 * @param options - How long to wait for an index, and a signal that ends the call.
 * @returns The absolute paths of the other files it references, each once.
 * @throws {CapabilityUnavailableError} When the project had no index in that time, so nothing could be resolved.
 */
export async function resolveReferences(path: string, options: CapabilityWaitOptions = {}) {
  return ideLink().sendMessage(
    WorkspaceMessageType.RESOLVE_REFERENCES,
    {
      path,
      ...waitLimit(options)
    },
    { signal: options.signal }
  );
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
