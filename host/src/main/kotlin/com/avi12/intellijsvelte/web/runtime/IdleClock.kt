package com.avi12.intellijsvelte.web.runtime

/** When the last input came, and what that says; times are in milliseconds of any steady clock. */
internal class IdleClock(
  private val now: () -> Long
) {
  @Volatile private var lastInput = now()

  var isIdle = false
    private set

  fun quietMilliseconds(): Long = (now() - lastInput).coerceAtLeast(0)

  /** Records an input; true when it ends an idle spell. */
  fun input(): Boolean {
    lastInput = now()
    val isBack = isIdle
    isIdle = false
    return isBack
  }

  /** How long until the user counts as idle; 0 once they do. */
  fun millisecondsUntilIdle(threshold: Long): Long = (threshold - quietMilliseconds()).coerceAtLeast(0)

  /** True when the threshold has just been passed. */
  fun passed(threshold: Long): Boolean {
    val isNewlyIdle = !isIdle && millisecondsUntilIdle(threshold) == 0L
    if (isNewlyIdle) {
      isIdle = true
    }
    return isNewlyIdle
  }

  /** Forgets that the user was reported idle. */
  fun reset() {
    isIdle = false
  }
}
