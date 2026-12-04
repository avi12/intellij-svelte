package com.avi12.intellijsvelte.ui.paint

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.ui.EventName
import java.awt.event.FocusEvent
import java.awt.event.FocusListener
import java.awt.event.MouseAdapter
import java.awt.event.MouseEvent
import javax.swing.JComponent
import javax.swing.SwingUtilities

/** The states of a component only the IDE sees; mirrors `HOST_STATES` in `src/protocol/names/parts.ts`. */
internal enum class HostState(
  val wireName: String
) {
  HOVER("hover"),
  ACTIVE("active"),
  FOCUS("focus")
}

/** Which [HostState]s hold now, and the payload of the `state` event that tells the app when one changed. */
internal class HostStateSet {
  private val active = linkedSetOf<HostState>()

  /** Returns whether the state was not already in that position, so the caller reports only a real change. */
  fun set(
    state: HostState,
    isOn: Boolean
  ): Boolean {
    if (isOn) {
      return active.add(state)
    }
    return active.remove(state)
  }

  fun payload(): JsonValue = jsonObject(STATES to JsonArray(active.map { JsonString(it.wireName) }))

  private companion object {
    const val STATES = "states"
  }
}

/** Watches a component's pointer and focus and reports each change as a `state` event. */
internal object HostStateReporter {
  fun install(
    control: JComponent,
    report: (name: String, payload: JsonValue) -> Unit
  ) {
    val states = HostStateSet()

    fun change(
      state: HostState,
      isOn: Boolean
    ) {
      if (states.set(state, isOn)) {
        report(EventName.STATE, states.payload())
      }
    }
    control.addMouseListener(
      object : MouseAdapter() {
        override fun mouseEntered(event: MouseEvent) = change(HostState.HOVER, true)

        override fun mouseExited(event: MouseEvent) {
          val isStillInside = control.contains(event.point)
          change(HostState.HOVER, isStillInside)
          change(HostState.ACTIVE, false)
        }

        override fun mousePressed(event: MouseEvent) = change(HostState.ACTIVE, SwingUtilities.isLeftMouseButton(event))

        override fun mouseReleased(event: MouseEvent) = change(HostState.ACTIVE, false)
      }
    )
    control.addFocusListener(
      object : FocusListener {
        override fun focusGained(event: FocusEvent) = change(HostState.FOCUS, true)

        override fun focusLost(event: FocusEvent) = change(HostState.FOCUS, false)
      }
    )
  }
}
