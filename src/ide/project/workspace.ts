import { ideLink } from "#src/ide/connection.js";
import { holdUntilStop } from "#src/ide/session.js";
import type { FilesChanged } from "#src/protocol/areas/editor/workspace.js";
import type { IdeLink } from "#src/protocol/link.js";
import { MessageType } from "#src/protocol/names/message-type.js";

type FilesListener = (change: FilesChanged) => void;

/** The host's reports of changed files over one link: who hears them, and how they are switched off. */
interface FileWatch {
  readonly listeners: Set<FilesListener>;
  stop(): void;
}

const watches = new WeakMap<IdeLink, FileWatch>();

function startWatching(link: IdeLink) {
  const listeners = new Set<FilesListener>();
  const removeHandler = link.onMessage(MessageType.FILES_CHANGED, ({ data }) => {
    for (const listener of listeners) {
      listener(data);
    }
  });
  const letGo = holdUntilStop(stop);

  function stop() {
    letGo();
    removeHandler();
    listeners.clear();
    watches.delete(link);
    link.notify(MessageType.WATCH_FILES, { isWatching: false });
  }

  const watch: FileWatch = {
    listeners,
    stop
  };
  watches.set(link, watch);
  link.notify(MessageType.WATCH_FILES, { isWatching: true });
  return watch;
}

/**
 * Hears files of the project being created, changed, moved or deleted, on disk or by the IDE. The IDE watches only
 * while someone listens, and gathers what changes within a moment into one call.
 *
 * @example
 * const stop = onFilesChanged(({ paths }) => console.error(paths.length, "files changed"));
 * // later
 * stop();
 *
 * @param listener - Gets the absolute paths that changed, each once.
 * @returns What stops the listening.
 */
export function onFilesChanged(listener: FilesListener) {
  const link = ideLink();
  const watch = watches.get(link) ?? startWatching(link);
  watch.listeners.add(listener);
  return () => {
    watch.listeners.delete(listener);
    const isUnheard = watch.listeners.size === 0;
    const isWatching = watches.get(link) === watch;
    if (isUnheard && isWatching) {
      watch.stop();
    }
  };
}

/**
 * The font families installed on the machine, as the IDE's Java runtime lists them.
 *
 * @example
 * const fonts = await listFonts();
 * const hasFiraCode = fonts.includes("Fira Code");
 *
 * @returns The family names, in the system's order.
 */
export function listFonts() {
  return ideLink().sendMessage(MessageType.LIST_FONTS);
}

/**
 * The name and folder of the open project.
 *
 * @example
 * const { name, basePath } = await readProjectInfo();
 * console.error(name, "lives in", basePath ?? "no folder");
 */
export function readProjectInfo() {
  return ideLink().sendMessage(MessageType.READ_PROJECT_INFO);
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
  return ideLink().sendMessage(MessageType.READ_THEME_COLORS);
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
  return ideLink().sendMessage(MessageType.RESOLVE_REFERENCES, { path });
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
  return ideLink().sendMessage(MessageType.SEND_KEYS, { keys: [...keys] });
}

/**
 * Opens a web page in the user's browser.
 *
 * @example
 * await openInBrowser("https://svelte.dev/docs");
 *
 * @param url - An `http` or `https` address; anything else is rejected.
 */
export function openInBrowser(url: string) {
  return ideLink().sendMessage(MessageType.OPEN_IN_BROWSER, { url });
}
