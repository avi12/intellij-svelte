package com.avi12.intellijsvelte.bridge.call

/** Where a call made while the IDE waits for the app can run, given the thread that waits. */
internal enum class NestedThread {
  HERE,
  ELSEWHERE,
  REFUSED;

  companion object {
    fun of(
      choice: ThreadChoice,
      isUiThread: Boolean,
      hasReadAccess: Boolean
    ): NestedThread {
      val isBoundToUi = choice == ThreadChoice.EDT || choice == ThreadChoice.WRITE_COMMAND
      val isUpgrade = choice == ThreadChoice.WRITE_COMMAND && hasReadAccess
      return when {
        !isBoundToUi || isUiThread -> HERE
        isUpgrade -> REFUSED
        else -> ELSEWHERE
      }
    }
  }
}
