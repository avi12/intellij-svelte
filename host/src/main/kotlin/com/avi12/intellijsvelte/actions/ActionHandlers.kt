package com.avi12.intellijsvelte.actions

import com.avi12.intellijsvelte.icons.IconSources
import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.surface.HostAction
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.ide.ActivityTracker
import com.intellij.openapi.actionSystem.ActionManager
import com.intellij.openapi.actionSystem.ActionPlaces
import com.intellij.openapi.application.EDT
import com.intellij.openapi.application.ModalityState
import com.intellij.openapi.application.asContextElement
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.ActionCallback
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import javax.swing.Icon
import kotlin.coroutines.resume

internal fun stateIn(data: JsonValue): ActionState =
  ActionState(
    isEnabled = data.member(Field.IS_ENABLED).booleanOrNull(),
    isVisible = data.member(Field.IS_VISIBLE).booleanOrNull(),
    isSelected = data.member(Field.IS_SELECTED).booleanOrNull(),
    text = data.member(Field.TEXT).stringOrNull(),
    icon = data.member(Field.ICON).stringOrNull()?.let(::requireIcon)
  )

private fun requireIcon(name: String): Icon =
  IconSources.named(name) ?: IconSources.file(name) ?: error("No such icon: $name")

private fun setState(
  project: Project,
  data: JsonValue
): JsonValue {
  val actionId = data.requireString(Field.ACTION_ID)
  val action = ActionManager.getInstance().getAction(actionId) ?: error("No such action: $actionId")
  val isOwn = action is HostAction || action is HostToggleAction
  check(isOwn) { "$actionId is not an action of this plugin: only its own actions can be restyled" }
  project.service<ActionStates>().cache.merge(actionId, stateIn(data))
  // Toolbars redraw on activity; without this a button would keep its old look until the user moved the mouse
  ActivityTracker.getInstance().inc()
  return JsonNull
}

private fun setUpdaters(
  project: Project,
  data: JsonValue
): JsonValue {
  project.service<ActionStates>().updaters = data.member(Field.ACTION_IDS).stringsOrEmpty().toSet()
  ActivityTracker.getInstance().inc()
  return JsonNull
}

// An expression body on purpose: detekt 1.23.8 (IgnoredReturnValue) throws an NPE resolving the package of
// ActionCallback when a call on it is a bare statement
private fun reject(callback: ActionCallback) = callback.setRejected()

/** Runs an action as the user would, in whatever has the focus, in a dialog too; fails when it is not available there. */
private suspend fun runAction(data: JsonValue): JsonValue {
  val actionId = data.requireString(Field.ACTION_ID)
  val manager = ActionManager.getInstance()
  val action = manager.getAction(actionId) ?: error("No such action: $actionId")
  val isDone =
    withContext(Dispatchers.EDT + ModalityState.any().asContextElement()) {
      val callback = manager.tryToExecute(action, null, null, ActionPlaces.UNKNOWN, true)
      suspendCancellableCoroutine { continuation ->
        val settling =
          callback
            .doWhenDone(Runnable { continuation.resume(true) })
            .doWhenRejected(Runnable { continuation.resume(false) })
        continuation.invokeOnCancellation { reject(settling) }
      }
    }
  check(isDone) { "The action $actionId is not available where the focus is" }
  return JsonNull
}

/** How the plugin's actions look (kept in a cache the actions read), and running any action of the IDE by id. */
internal fun actionHandlers(context: IdeContext): Map<String, IdeHandler> {
  context.scope.launch { ActionGroups.warnOfMissing() }
  return mapOf(
    MessageType.SET_ACTION_STATE to { data -> setState(context.project, data) },
    MessageType.RUN_ACTION to { data -> runAction(data) },
    MessageType.SET_ACTION_UPDATERS to { data -> setUpdaters(context.project, data) }
  )
}
