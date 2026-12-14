import { ideLink } from "#src/ide/connection.js";
import type { ReportProgress } from "#src/protocol/areas/ui/progress.js";
import { ProgressLocation } from "#src/protocol/areas/ui/progress.js";
import { ProgressMessageType } from "#src/protocol/areas/ui/progress.js";

/** What `withProgress` says about the work: only the title is required. */
export interface ProgressOptions {
  /** The name of the work, as the progress shows it. */
  title: string;
  /**
   * Where the progress is shown: `"statusBar"` (the default) is a background task, `"modal"` blocks the IDE.
   *
   * @see https://plugins.jetbrains.com/docs/intellij/background-processes.html
   */
  location?: ProgressLocation;
  /** Whether the progress has a Cancel button, which aborts `progress.signal` (`false` when left out). */
  isCancellable?: boolean;
  /** Another signal that aborts `progress.signal` too, such as one the plugin already holds. */
  signal?: AbortSignal;
  /** A balloon shown when the work succeeds: `true` for "<title> finished", or the text itself. */
  notify?: boolean | string;
}

/** What the work is given to report with and to hear a cancel from. */
export interface Progress {
  /** Aborts when the user presses Cancel, or when `options.signal` aborts; the work decides how to stop. */
  readonly signal: AbortSignal;
  /** Moves the progress: `value` is a share from 0 to 1 (leave it out for work of unknown length), `message` what is happening. */
  report(update: Pick<ReportProgress, "value" | "message">): void;
}

let lastProgressId = 0;

/**
 * Shows a progress while `task` runs and returns what it returns; an error it throws propagates, and the progress
 * ends either way. Cancel aborts `progress.signal`, as a `fetch` is cancelled in the browser.
 *
 * @example
 * await withProgress({ title: "Indexing", isCancellable: true }, async progress => {
 *   for (const [i, file] of files.entries()) {
 *     progress.signal.throwIfAborted();
 *     progress.report({ value: i / files.length, message: file });
 *   }
 * });
 *
 * @see https://plugins.jetbrains.com/docs/intellij/background-processes.html
 * @param options - The title, and where the progress is shown, whether it can be cancelled, a signal to follow and a result balloon.
 * @param task - The work; it is given the `Progress` to report with.
 * @returns What `task` returns.
 */
export async function withProgress<Result>(
  { title, location = ProgressLocation.STATUS_BAR, isCancellable = false, signal, notify }: ProgressOptions,
  task: (progress: Progress) => Result | Promise<Result>
) {
  const link = ideLink();
  const progressId = lastProgressId++;
  const cancel = new AbortController();
  const followed = signal ? AbortSignal.any([cancel.signal, signal]) : cancel.signal;
  const stopListening = link.onMessage(ProgressMessageType.PROGRESS_CANCELLED, ({ data }) => {
    if (data.progressId === progressId) {
      cancel.abort(new DOMException("The progress was cancelled", "AbortError"));
    }
  });
  await link.sendMessage(ProgressMessageType.START_PROGRESS, {
    progressId,
    title,
    location,
    isCancellable
  });
  let notice: string | undefined;
  try {
    const result = await task({
      signal: followed,
      report: ({ value, message }) =>
        link.notify(ProgressMessageType.REPORT_PROGRESS, {
          progressId,
          value,
          message
        })
    });
    notice = notify === true ? `${title} finished` : notify || undefined;
    return result;
  } finally {
    stopListening();
    link.notify(ProgressMessageType.END_PROGRESS, {
      progressId,
      notice
    });
  }
}
