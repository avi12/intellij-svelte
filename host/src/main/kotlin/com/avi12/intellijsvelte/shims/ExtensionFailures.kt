package com.avi12.intellijsvelte.shims

import com.avi12.intellijsvelte.wire.describeFailure
import java.util.concurrent.CancellationException
import java.util.concurrent.ConcurrentHashMap

/** Tells the log about a failing extension once, so a method the platform calls every second does not flood it. */
internal class ExtensionFailures(
  private val log: (String) -> Unit
) {
  private val reported = ConcurrentHashMap.newKeySet<String>()

  fun report(
    extensionId: String,
    method: String,
    failure: Throwable
  ) {
    if (failure is CancellationException) {
      return
    }

    if (reported.add(extensionId)) {
      log("Extension $extensionId failed in $method (${describeFailure(failure)}); its later failures are not logged")
    }
  }
}
