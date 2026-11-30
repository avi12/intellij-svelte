package com.avi12.intellijsvelte.bridge

import java.lang.reflect.InvocationTargetException

/** A call the bridge refuses or cannot make; its message names what was called and the fix, and is what the app reads. */
internal class BridgeFailure(
  message: String,
  cause: Throwable? = null
) : RuntimeException(message, cause)

/** What went wrong in a call, as the app reads it: the Java exception's class and message, then the member called. */
internal fun describeCallFailure(
  failure: Throwable,
  member: String
): String {
  val thrown = (failure as? InvocationTargetException)?.targetException ?: failure
  if (thrown is BridgeFailure) {
    return thrown.message ?: member
  }
  val detail = thrown.message?.let { ": $it" }.orEmpty()
  return "${thrown.javaClass.name}$detail (calling $member)"
}
