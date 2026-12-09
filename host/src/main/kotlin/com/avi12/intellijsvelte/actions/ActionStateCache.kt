package com.avi12.intellijsvelte.actions

import com.intellij.openapi.actionSystem.Presentation
import com.intellij.openapi.components.Service
import java.util.concurrent.ConcurrentHashMap
import javax.swing.Icon

/** How the app wants one of its actions presented; a part that is null was never set and keeps what the IDE has. */
internal data class ActionState(
  val isEnabled: Boolean? = null,
  val isVisible: Boolean? = null,
  val isSelected: Boolean? = null,
  val text: String? = null,
  val icon: Icon? = null
) {
  fun mergedWith(change: ActionState): ActionState =
    ActionState(
      isEnabled = change.isEnabled ?: isEnabled,
      isVisible = change.isVisible ?: isVisible,
      isSelected = change.isSelected ?: isSelected,
      text = change.text ?: text,
      icon = change.icon ?: icon
    )

  fun applyTo(presentation: Presentation) {
    isEnabled?.let { presentation.isEnabled = it }
    isVisible?.let { presentation.isVisible = it }
    text?.let { presentation.setText(it, false) }
    icon?.let { presentation.icon = it }
  }
}

/**
 * What the app last said about each action, by id. The app writes it from the wire and the IDE reads it whenever
 * it draws an action, from any thread, so drawing never waits for the app.
 */
internal class ActionStateCache {
  private val states = ConcurrentHashMap<String, ActionState>()

  fun merge(
    actionId: String,
    change: ActionState
  ) {
    states.merge(actionId, change) { current, next -> current.mergedWith(next) }
  }

  fun stateOf(actionId: String): ActionState = states[actionId] ?: UNSET

  private companion object {
    val UNSET = ActionState()
  }
}

/** One project's action states: each project runs its own app, which may present the same action differently. */
@Service(Service.Level.PROJECT)
class ActionStates {
  internal val cache = ActionStateCache()

  /** The actions whose `update` the app answers. */
  @Volatile internal var updaters: Set<String> = emptySet()
}
