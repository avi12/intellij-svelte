package com.avi12.intellijsvelte.actions

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.openapi.actionSystem.ActionUpdateThread
import com.intellij.openapi.actionSystem.AnActionEvent
import com.intellij.openapi.actionSystem.ToggleAction
import com.intellij.openapi.actionSystem.Toggleable
import com.intellij.openapi.components.service

/**
 * An action with a check mark the app handles. The mark is what the app last said, flipped at once on a click so
 * the menu never lags behind; the app is told the state the click asked for and may say otherwise.
 */
class HostToggleAction :
  ToggleAction(),
  HostExtension {
  override fun getActionUpdateThread(): ActionUpdateThread = ActionUpdateThread.BGT

  override fun isSelected(event: AnActionEvent): Boolean = stateFor(event, this)?.isSelected ?: false

  override fun setSelected(
    event: AnActionEvent,
    state: Boolean
  ) {
    val project = event.project ?: return
    val actionId = event.actionManager.getId(this) ?: return
    project.service<ActionStates>().cache.merge(actionId, ActionState(isSelected = state))
    sendPerformed(event, this, state)
  }

  override fun update(event: AnActionEvent) {
    super.update(event)
    stateFor(event, this)?.applyTo(event.presentation)
    applyComputedState(event, this)?.isSelected?.let { Toggleable.setSelected(event.presentation, it) }
    hideWhenUnavailable(event, this)
  }
}
