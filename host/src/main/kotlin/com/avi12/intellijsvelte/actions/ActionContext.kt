package com.avi12.intellijsvelte.actions

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.actionSystem.AnAction
import com.intellij.openapi.actionSystem.AnActionEvent
import com.intellij.openapi.actionSystem.CommonDataKeys
import com.intellij.openapi.components.service

/** Where the user was when an action ran, as the app is told; a part the place does not have is null or empty. */
internal data class ActionContext(
  val path: String?,
  val selectedPaths: List<String>,
  val selectionStart: Int?,
  val selectionEnd: Int?,
  val place: String?,
  val isSelected: Boolean?
) {
  fun toJson(): JsonValue =
    jsonObject(
      Field.PATH to path.toJson(),
      Field.SELECTED_PATHS to JsonArray(selectedPaths.map { it.toJson() }),
      Field.SELECTION_START to (selectionStart?.toJson() ?: JsonNull),
      Field.SELECTION_END to (selectionEnd?.toJson() ?: JsonNull),
      Field.PLACE to place.toJson(),
      Field.IS_SELECTED to (isSelected?.toJson() ?: JsonNull)
    )
}

/** Reads the context out of what the event already carries; it asks the IDE for nothing more, so it never waits. */
internal fun contextOf(
  event: AnActionEvent,
  isSelected: Boolean?
): ActionContext {
  val file = event.getData(CommonDataKeys.VIRTUAL_FILE)
  val files = event.getData(CommonDataKeys.VIRTUAL_FILE_ARRAY)?.toList() ?: listOfNotNull(file)
  val selection = event.getData(CommonDataKeys.EDITOR)?.takeUnless { it.isDisposed }?.selectionModel
  return ActionContext(
    path = file?.path,
    selectedPaths = files.map { it.path },
    selectionStart = selection?.selectionStart,
    selectionEnd = selection?.selectionEnd,
    place = event.place.takeIf { it.isNotEmpty() },
    isSelected = isSelected
  )
}

/**
 * What the app last said about the action the event is for, over the picture icon the build gave it; outside a project
 * only that icon, and null for an action with neither.
 */
internal fun stateFor(
  event: AnActionEvent,
  action: AnAction
): ActionState? {
  val actionId = event.actionManager.getId(action) ?: return null
  val declared = ActionIcons.declared[actionId]?.let { ActionState(icon = it) }
  val said =
    event.project
      ?.service<ActionStates>()
      ?.cache
      ?.stateOf(actionId) ?: return declared
  return declared?.mergedWith(said) ?: said
}

/** Tells the app the user ran an action, starting the app when this is the first thing the plugin is asked to do. */
internal fun sendPerformed(
  event: AnActionEvent,
  action: AnAction,
  isSelected: Boolean? = null
) {
  val project = event.project ?: return
  val actionId = event.actionManager.getId(action) ?: return
  val host = project.service<HostService>()
  host.ensureStarted()
  host.send(
    MessageType.ACTION_PERFORMED,
    jsonObject(Field.ACTION_ID to actionId.toJson(), Field.CONTEXT to contextOf(event, isSelected).toJson())
  )
}
