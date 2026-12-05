// The web's `Worker`, over `node:worker_threads`.

import { Worker as Thread } from "node:worker_threads";

import { holdUntilStop } from "#src/ide/session.js";

// Gives the thread the names a dedicated worker has, then runs its module. What arrives before the module has set its
// listener waits in the port.
const BOOTSTRAP = `
import { parentPort, workerData } from "node:worker_threads";
const events = new EventTarget();
let handler = null;
const queued = [];
globalThis.self = globalThis;
globalThis.name = workerData.name;
globalThis.addEventListener = events.addEventListener.bind(events);
globalThis.removeEventListener = events.removeEventListener.bind(events);
globalThis.postMessage = (message, transfer) => parentPort.postMessage(message, transfer);
globalThis.close = () => process.exit();
Object.defineProperty(globalThis, "onmessage", { get: () => handler, set: next => { handler = next; } });
await import(workerData.url);
parentPort.on("message", data => {
  const event = new MessageEvent("message", { data });
  handler?.call(globalThis, event);
  events.dispatchEvent(event);
});
`;

/** What `new Worker` takes. */
export interface WorkerOptions {
  name?: string;
}

/**
 * The web's dedicated `Worker`. The script is a module named by a `file:` URL; inside it, `self`, `postMessage`,
 * `onmessage`, `addEventListener` and `close` work as in a browser. It is terminated when the plugin stops.
 *
 * @example
 *   const worker = new Worker(new URL("./count.js", import.meta.url));
 *   worker.onmessage = ({ data }) => console.error(data);
 *   worker.postMessage("start");
 */
export class Worker extends EventTarget {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  private readonly thread: Thread;
  private readonly letGo: () => void;

  constructor(scriptURL: string | URL, { name = "" }: WorkerOptions = {}) {
    super();
    const url = new URL(scriptURL);
    this.thread = new Thread(new URL(`data:text/javascript,${encodeURIComponent(BOOTSTRAP)}`), {
      workerData: {
        url: url.href,
        name
      }
    });
    this.letGo = holdUntilStop(() => this.terminate());
    this.thread.on("message", (data: unknown) => {
      const event = new MessageEvent("message", { data });
      this.onmessage?.(event);
      this.dispatchEvent(event);
    });
    this.thread.on("error", (error: Error) => {
      const event = new ErrorEvent("error", {
        message: error.message,
        error
      });
      this.onerror?.(event);
      this.dispatchEvent(event);
    });
    this.thread.once("exit", () => this.letGo());
  }

  // Positional, as the web's postMessage is.
  postMessage(message: unknown, transfer?: readonly ArrayBuffer[]) {
    this.thread.postMessage(message, transfer);
  }

  terminate() {
    this.letGo();
    void this.thread.terminate();
  }

  /** Whether the thread is gone; the IDE's addition. */
  get isTerminated() {
    return this.thread.threadId === -1;
  }
}
