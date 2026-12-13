package com.avi12.intellijsvelte.dev.errors

/** Looks at the errors in order and says which are news: each cause once, and no flood from a loop that fails. */
internal class IdeErrorFilter(
  private val limit: Int = REPORTS_PER_WINDOW,
  private val windowMillis: Long = WINDOW_MILLIS
) {
  private val seen = HashSet<String>()
  private var windowStart = 0L
  private var inWindow = 0

  /** What makes two errors the same: the exception class and the plugin frame nearest the throw. */
  fun keyOf(error: IdeError): String {
    val frame = pluginFrameOf(error)
    val where = frame?.let { "${it.owner}.${it.method}:${it.line}" } ?: error.loggerName
    return "${error.throwableClass ?: error.message.take(KEY_MESSAGE_LENGTH)} @ $where"
  }

  /** Whether [error] is to be reported at [now]; a yes is remembered, so the same error is never one twice. */
  @Synchronized
  fun accepts(
    error: IdeError,
    now: Long
  ): Boolean {
    if (!involvesPlugin(error)) {
      return false
    }
    val isWindowOver = now - windowStart >= windowMillis
    if (isWindowOver) {
      windowStart = now
      inWindow = 0
    }
    val isFlooding = inWindow >= limit
    if (isFlooding) {
      return false
    }
    val isRepeat = !seen.add(keyOf(error))
    if (isRepeat) {
      return false
    }
    inWindow++
    return true
  }

  private companion object {
    const val REPORTS_PER_WINDOW = 10
    const val WINDOW_MILLIS = 60_000L
    const val KEY_MESSAGE_LENGTH = 80
  }
}
