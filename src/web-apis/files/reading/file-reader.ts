// The web's `FileReader`, over Node's `Blob`.

import { holdUntilStop } from "#src/ide/session.js";

import { FileReaderState } from "./reader-state.ts";

type ReaderHandler = ((event: Event) => void) | null;

/**
 * The web's `FileReader`: reads a `Blob` or `File` and reports with `load`, `error`, `abort` and `loadend`. A read in
 * flight is aborted when the plugin stops.
 *
 * @example
 *   const reader = new FileReader();
 *   reader.onload = () => console.error(reader.result);
 *   reader.readAsText(await handle.getFile());
 */
export class FileReader extends EventTarget {
  static readonly EMPTY = FileReaderState.EMPTY;
  static readonly LOADING = FileReaderState.LOADING;
  static readonly DONE = FileReaderState.DONE;
  readyState: FileReaderState = FileReaderState.EMPTY;
  result: string | ArrayBuffer | null = null;
  error: DOMException | null = null;
  onloadstart: ReaderHandler = null;
  onload: ReaderHandler = null;
  onerror: ReaderHandler = null;
  onabort: ReaderHandler = null;
  onloadend: ReaderHandler = null;
  private current: object | null = null;
  private letGo: (() => void) | null = null;

  readAsArrayBuffer(blob: Blob) {
    this.read({
      blob,
      convert: bytes => bytes
    });
  }

  // Positional, as the web's FileReader is.
  readAsText(blob: Blob, encoding = "utf-8") {
    this.read({
      blob,
      convert: bytes => new TextDecoder(encoding).decode(bytes)
    });
  }

  readAsDataURL(blob: Blob) {
    const type = blob.type || "application/octet-stream";
    this.read({
      blob,
      convert: bytes => `data:${type};base64,${Buffer.from(bytes).toString("base64")}`
    });
  }

  abort() {
    if (this.readyState !== FileReaderState.LOADING) {
      return;
    }

    this.error = new DOMException("The read was aborted", "AbortError");
    this.finish("abort");
  }

  private read({ blob, convert }: { blob: Blob; convert: (bytes: ArrayBuffer) => string | ArrayBuffer }) {
    if (this.readyState === FileReaderState.LOADING) {
      throw new DOMException("The reader is already reading", "InvalidStateError");
    }

    const token = {};
    this.current = token;
    this.readyState = FileReaderState.LOADING;
    this.result = null;
    this.error = null;
    this.letGo = holdUntilStop(() => this.abort());
    queueMicrotask(() => {
      if (this.current === token) {
        this.emit("loadstart");
      }
    });
    void blob
      .arrayBuffer()
      .then(bytes => {
        if (this.current === token) {
          this.result = convert(bytes);
          this.finish("load");
        }
      })
      .catch((cause: unknown) => {
        if (this.current === token) {
          this.error = new DOMException(String(cause), "NotReadableError");
          this.finish("error");
        }
      });
  }

  private finish(type: "load" | "error" | "abort") {
    this.current = null;
    this.letGo?.();
    this.readyState = FileReaderState.DONE;
    this.emit(type);
    this.emit("loadend");
  }

  private emit(type: "loadstart" | "load" | "error" | "abort" | "loadend") {
    const event = new Event(type);
    this[`on${type}`]?.(event);
    this.dispatchEvent(event);
  }
}
