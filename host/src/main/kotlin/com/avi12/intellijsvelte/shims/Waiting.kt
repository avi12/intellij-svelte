package com.avi12.intellijsvelte.shims

/** How a call waits for the app's answer; the generated classes pick one per method (`src/extensions/wait.ts`). */
internal sealed interface Waiting {
  /** Polls for the answer, giving up when the progress is cancelled; on the UI thread it is bounded like [EdtBounded]. */
  data class Cancellable(
    val timeoutMs: Long
  ) : Waiting

  /** Waits at most [timeoutMs] whatever the thread, then the caller's default answer stands. */
  data class EdtBounded(
    val timeoutMs: Long
  ) : Waiting

  /** Answers from the last answer and asks again behind it. */
  data object Cached : Waiting

  companion object {
    fun cancellable(timeoutMs: Long): Waiting = Cancellable(timeoutMs)

    fun edtBounded(timeoutMs: Long): Waiting = EdtBounded(timeoutMs)

    fun cached(): Waiting = Cached
  }
}
