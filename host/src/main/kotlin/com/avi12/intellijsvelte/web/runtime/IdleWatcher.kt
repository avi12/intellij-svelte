package com.avi12.intellijsvelte.web.runtime

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.RuntimeMessage
import com.avi12.intellijsvelte.wire.web.runtime.IdleStateName
import com.avi12.intellijsvelte.wire.web.runtime.RuntimeField
import com.intellij.openapi.Disposable
import com.intellij.openapi.util.Disposer
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.awt.AWTEvent
import java.awt.Toolkit
import java.awt.event.AWTEventListener

/**
 * Follows the keys and the mouse inside the IDE and tells the app when the user passes the threshold and when they
 * come back. An input only writes a timestamp.
 */
internal class IdleWatcher(
  private val context: IdeContext,
  private val watchId: Int,
  private val threshold: Long
) {
  private val clock = IdleClock { System.nanoTime() / NANOSECONDS_PER_MILLISECOND }
  private val life: Disposable = Disposer.newDisposable("intellij-svelte idle")
  private var waiting: Job? = null

  @Synchronized
  fun start() {
    Disposer.register(context.parent, life)
    val listener = AWTEventListener { input() }
    val mask =
      AWTEvent.KEY_EVENT_MASK or AWTEvent.MOUSE_EVENT_MASK or AWTEvent.MOUSE_MOTION_EVENT_MASK or
        AWTEvent.MOUSE_WHEEL_EVENT_MASK
    Toolkit.getDefaultToolkit().addAWTEventListener(listener, mask)
    Disposer.register(life) { Toolkit.getDefaultToolkit().removeAWTEventListener(listener) }
    await()
  }

  @Synchronized
  fun stop() {
    waiting?.cancel(null)
    Disposer.dispose(life)
  }

  private fun await() {
    waiting =
      context.scope.launch {
        while (!clock.passed(threshold)) {
          delay(clock.millisecondsUntilIdle(threshold))
        }
        report(IdleStateName.IDLE)
      }
  }

  private fun input() {
    val isBack = clock.input()
    if (isBack) {
      report(IdleStateName.ACTIVE)
      await()
    }
  }

  private fun report(state: IdleStateName) {
    val data =
      jsonObject(
        RuntimeField.WATCH_ID to watchId.toJson(),
        Field.STATE to state.wireName.toJson()
      )
    context.send(RuntimeMessage.IDLE_STATE_CHANGED, data)
  }

  private companion object {
    const val NANOSECONDS_PER_MILLISECOND = 1_000_000L
  }
}
