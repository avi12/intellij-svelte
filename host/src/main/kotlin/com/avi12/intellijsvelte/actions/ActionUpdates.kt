package com.avi12.intellijsvelte.actions

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.actionSystem.AnAction
import com.intellij.openapi.actionSystem.AnActionEvent
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.service

/** How long a menu waits for an action's `update` before it draws what it had. */
private const val UPDATE_TIMEOUT_MS = 300L

/**
 * Asks the app's `update` of an action that has one and applies the answer, which it also returns. Not on the UI
 * thread, which would wait.
 */
internal fun applyComputedState(
  event: AnActionEvent,
  action: AnAction
): ActionState? {
  val state = askUpdate(event, action)?.let(::stateIn)
  state?.applyTo(event.presentation)
  return state
}

private fun askUpdate(
  event: AnActionEvent,
  action: AnAction
): JsonValue? {
  val project = event.project
  val actionId = event.actionManager.getId(action)
  val hasUpdate = project != null && actionId in project.service<ActionStates>().updaters
  val isSkipped = !hasUpdate || ApplicationManager.getApplication().isDispatchThread
  if (isSkipped) {
    return null
  }
  val question = jsonObject(Field.ACTION_ID to actionId.toJson(), Field.CONTEXT to contextOf(event, null).toJson())
  val answer = NodeQuery.request(project, MessageType.UPDATE_ACTION, question)
  return NodeQuery.await(answer, UPDATE_TIMEOUT_MS)
}
