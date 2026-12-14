import { writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

import { ideLink } from "#src/ide/connection.js";
import { ChooserMode } from "#src/protocol/areas/web/data/files.js";
import type { ChooseFiles } from "#src/protocol/areas/web/data/files.js";
import { FilesMessageType } from "#src/protocol/areas/web/data/files.js";

import { FileSystemHandleKind, WellKnownDirectory } from "./enums.ts";
import { FileSystemDirectoryHandle, FileSystemFileHandle } from "./handles.ts";
import type { FileSystemHandle } from "./handles.ts";

const HOME_FOLDERS: Record<WellKnownDirectory, string> = {
  [WellKnownDirectory.DESKTOP]: "Desktop",
  [WellKnownDirectory.DOCUMENTS]: "Documents",
  [WellKnownDirectory.DOWNLOADS]: "Downloads",
  [WellKnownDirectory.MUSIC]: "Music",
  [WellKnownDirectory.PICTURES]: "Pictures",
  [WellKnownDirectory.VIDEOS]: "Videos"
};

/** The web's `FilePickerAcceptType`; the IDE filters by the extensions, so a MIME type alone filters nothing. */
export interface FilePickerAcceptType {
  readonly description?: string;
  readonly accept: Readonly<Record<string, `.${string}` | readonly `.${string}`[]>>;
}

/** What every picker takes. `title`, `description` and `showHiddenFiles` are the IDE's `FileChooserDescriptor`'s. */
export interface PickerOptions {
  /** Where the dialog opens: a handle or a folder of the user's home; the project's folder when left out. */
  readonly startIn?: FileSystemHandle | WellKnownDirectory;
  readonly title?: string;
  readonly description?: string;
  readonly showHiddenFiles?: boolean;
}

/** The web's `OpenFilePickerOptions`. */
export interface OpenFilePickerOptions extends PickerOptions {
  readonly multiple?: boolean;
  /** What may be chosen; every file when left out. */
  readonly types?: readonly FilePickerAcceptType[];
}

/** The web's `SaveFilePickerOptions`. */
export interface SaveFilePickerOptions extends PickerOptions {
  readonly suggestedName?: string;
  readonly types?: readonly FilePickerAcceptType[];
}

function extensionsOf(types: readonly FilePickerAcceptType[]) {
  const extensions = types.flatMap(({ accept }) => Object.values(accept).flat());
  return [...new Set(extensions.map(extension => extension.slice(1)))];
}

function pathOfStart(startIn: FileSystemHandle | WellKnownDirectory) {
  if (typeof startIn === "string") {
    return join(homedir(), HOME_FOLDERS[startIn]);
  }

  return startIn.kind === FileSystemHandleKind.DIRECTORY ? startIn.path : dirname(startIn.path);
}

/** Shows the dialog and gives the chosen paths; closing it rejects with the web's `AbortError`. */
async function choose({
  mode,
  isMultiple = false,
  types = [],
  suggestedName,
  startIn,
  title,
  description,
  showHiddenFiles = false
}: PickerOptions & {
  mode: ChooseFiles["mode"];
  isMultiple?: boolean;
  types?: readonly FilePickerAcceptType[];
  suggestedName?: string | undefined;
}) {
  const paths = await ideLink().sendMessage(FilesMessageType.CHOOSE_FILES, {
    mode,
    isMultiple,
    showHiddenFiles,
    extensions: extensionsOf(types),
    ...(title === undefined ? {} : { title }),
    ...(description === undefined ? {} : { description }),
    ...(startIn === undefined ? {} : { startPath: pathOfStart(startIn) }),
    ...(suggestedName === undefined ? {} : { suggestedName })
  });
  const [first, ...rest] = paths;
  if (first === undefined) {
    throw new DOMException("The user aborted a request.", "AbortError");
  }

  return [first, ...rest] as const;
}

/**
 * The web's `showOpenFilePicker`, as the IDE's file chooser.
 *
 * @example
 *   const [handle] = await showOpenFilePicker({ types: [{ accept: { "application/json": ".json" } }] });
 */
export async function showOpenFilePicker({ multiple = false, ...options }: OpenFilePickerOptions = {}) {
  const [first, ...rest] = await choose({
    ...options,
    mode: ChooserMode.OPEN,
    isMultiple: multiple
  });
  return [new FileSystemFileHandle(first), ...rest.map(path => new FileSystemFileHandle(path))] as const;
}

/**
 * The web's `showSaveFilePicker`, as the IDE's save dialog. A new file is created empty, as in a browser.
 *
 * @example
 *   const handle = await showSaveFilePicker({ suggestedName: "report.txt" });
 */
export async function showSaveFilePicker(options: SaveFilePickerOptions = {}) {
  const [path] = await choose({
    ...options,
    mode: ChooserMode.SAVE
  });
  await writeFile(path, "", { flag: "a" });
  return new FileSystemFileHandle(path);
}

/**
 * The web's `showDirectoryPicker`, as the IDE's folder chooser.
 *
 * @example
 *   const folder = await showDirectoryPicker({ startIn: "documents" });
 */
export async function showDirectoryPicker(options: PickerOptions = {}) {
  const [path] = await choose({
    ...options,
    mode: ChooserMode.DIRECTORY
  });
  return new FileSystemDirectoryHandle(path);
}
