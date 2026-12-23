package com.avi12.intellijsvelte.surface

import com.avi12.intellijsvelte.actions.applyComputedState
import com.avi12.intellijsvelte.actions.hideWhenUnavailable
import com.avi12.intellijsvelte.actions.sendPerformed
import com.avi12.intellijsvelte.actions.stateFor
import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.openapi.actionSystem.ActionUpdateThread
import com.intellij.openapi.actionSystem.AnAction
import com.intellij.openapi.actionSystem.AnActionEvent

/**
 * An action the app handles: it tells the app the id it is registered under in `plugin.xml` and where the user was.
 * How it looks is what the app last said, read from a cache, so drawing a menu never asks the app.
 */
class HostAction :
  AnAction(),
  HostExtension {
  override fun getActionUpdateThread(): ActionUpdateThread = ActionUpdateThread.BGT

  override fun update(event: AnActionEvent) {
    stateFor(event, this)?.applyTo(event.presentation)
    applyComputedState(event, this)
    hideWhenUnavailable(event, this)
  }

  override fun actionPerformed(event: AnActionEvent) = sendPerformed(event, this)
}
