package com.avi12.intellijsvelte.web.commands

import com.avi12.intellijsvelte.actions.contextOf
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.windows.CommandsField
import com.intellij.openapi.actionSystem.AnActionEvent
import com.intellij.openapi.actionSystem.CommonDataKeys

/** The members that say where a menu opened, as a click and an opening both report them. */
internal fun menuPlaceOf(event: AnActionEvent): Map<String, JsonValue> {
  val where = contextOf(event, null)
  val editor = event.getData(CommonDataKeys.EDITOR)?.takeUnless { it.isDisposed }
  return mapOf(
    Field.PATH to where.path.toJson(),
    Field.SELECTED_PATHS to JsonArray(where.selectedPaths.map { it.toJson() }),
    Field.SELECTION_START to (where.selectionStart?.toJson() ?: JsonNull),
    Field.SELECTION_END to (where.selectionEnd?.toJson() ?: JsonNull),
    CommandsField.SELECTION_TEXT to editor?.selectionModel?.selectedText.toJson(),
    Field.PLACE to where.place.toJson()
  )
}
