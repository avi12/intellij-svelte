package com.avi12.intellijsvelte.bridge.call

import com.avi12.intellijsvelte.bridge.BridgeFailure
import com.avi12.intellijsvelte.bridge.session.NestedCall
import com.avi12.intellijsvelte.json.JsonValue
import com.intellij.openapi.application.ApplicationManager

private const val UPGRADE_REFUSED =
  "the IDE waits for this method under a read lock, so nothing can be written yet: answer first, then write"

/** A bridge request that carries the id of a call of the platform: run by the thread that waits, when it can. */
internal class NestedBridgeCall(
  private val specs: () -> List<CallSpec>,
  private val runner: CallRunner,
  private val threads: PlatformThreads,
  private val settle: (Result<List<JsonValue>>) -> Unit,
  private val dispatch: () -> Unit
) : NestedCall {
  override fun runHere() {
    val parsed = runCatching(specs)
    val calls = parsed.getOrElse { return settle(Result.failure(it)) }
    val places = runCatching { calls.map(::placeOf) }.getOrElse { return settle(Result.failure(it)) }
    when {
      NestedThread.REFUSED in places -> settle(Result.failure(BridgeFailure(UPGRADE_REFUSED)))
      NestedThread.ELSEWHERE in places -> dispatch()
      else -> settle(runCatching { runner.runHere(calls, threads::here) })
    }
  }

  override fun runElsewhere() = dispatch()

  private fun placeOf(spec: CallSpec): NestedThread {
    val application = ApplicationManager.getApplication()
    return NestedThread.of(runner.threadOf(spec), application.isDispatchThread, application.isReadAccessAllowed)
  }
}
