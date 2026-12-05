import type { WebGlobals } from "#src/web-apis/web-globals.js";

import { FileReader } from "./file-reader.ts";
import { FileSystemDirectoryHandle, FileSystemFileHandle, FileSystemHandle } from "./handles.ts";
import { FileSystemObserver } from "./observer.ts";
import { showDirectoryPicker, showOpenFilePicker, showSaveFilePicker } from "./pickers.ts";
import { FileSystemWritableFileStream } from "./writable.ts";

/** What this group puts where a browser has it. */
export const FILES_GLOBALS: WebGlobals = {
  global: {
    FileReader,
    FileSystemHandle,
    FileSystemFileHandle,
    FileSystemDirectoryHandle,
    FileSystemWritableFileStream,
    FileSystemObserver,
    showOpenFilePicker,
    showSaveFilePicker,
    showDirectoryPicker
  },
  navigator: {}
};
