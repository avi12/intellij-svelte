package com.avi12.intellijsvelte.harness

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.intellij.codeInsight.completion.CodeCompletionHandlerBase
import com.intellij.codeInsight.completion.CompletionType
import com.intellij.codeInsight.daemon.impl.HighlightInfo
import com.intellij.codeInsight.lookup.LookupManager
import com.intellij.ide.DataManager
import com.intellij.openapi.actionSystem.ActionManager
import com.intellij.openapi.actionSystem.ActionPlaces
import com.intellij.openapi.actionSystem.IdeActions
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.editor.actionSystem.TypedAction
import com.intellij.openapi.editor.impl.DocumentMarkupModel
import com.intellij.openapi.editor.markup.RangeHighlighter
import com.intellij.openapi.project.Project

/** Presses the keys one by one, so the typed and Enter handlers of the plugin run. */
internal fun typeInto(
  editor: Editor,
  text: String
): JsonValue {
  val context = DataManager.getInstance().getDataContext(editor.contentComponent)
  for (character in text) {
    val isEnter = character == '\n'
    if (isEnter) {
      runActionIn(editor, IdeActions.ACTION_EDITOR_ENTER)
    } else {
      TypedAction.getInstance().actionPerformed(editor, character, context)
    }
  }
  return JsonNull
}

internal fun runActionIn(
  editor: Editor,
  id: String
): JsonValue {
  val manager = ActionManager.getInstance()
  val action = requireNotNull(manager.getAction(id)) { "No action has the id '$id'" }
  manager.tryToExecute(action, null, editor.contentComponent, ActionPlaces.UNKNOWN, true)
  return JsonNull
}

/** As the popup that opens while typing, so a single suggestion is listed rather than inserted. */
internal fun startCompletion(
  project: Project,
  editor: Editor
): JsonValue {
  CodeCompletionHandlerBase(CompletionType.BASIC, false, true, true).invokeCompletion(project, editor)
  return JsonNull
}

internal fun completionsOf(editor: Editor): JsonValue =
  JsonArray(
    LookupManager
      .getActiveLookup(editor)
      ?.items
      .orEmpty()
      .map { it.lookupString.toJson() }
  )

private fun highlightersOf(
  project: Project,
  editor: Editor
): List<RangeHighlighter> {
  val ofDocument = DocumentMarkupModel.forDocument(editor.document, project, false)?.allHighlighters.orEmpty()
  return ofDocument.toList() + editor.markupModel.allHighlighters
}

/** What the highlighting passes found so far; the caller asks again until it is what it expects. */
internal fun highlightsOf(
  project: Project,
  editor: Editor
): JsonValue =
  JsonArray(
    highlightersOf(project, editor)
      .mapNotNull(HighlightInfo::fromRangeHighlighter)
      .filter { it.description != null }
      .map {
        jsonObject(
          Field.MESSAGE to it.description.toJson(),
          Field.SEVERITY to it.severity.name.toJson(),
          Field.START to it.startOffset.toJson(),
          Field.END to it.endOffset.toJson()
        )
      }
  )

internal fun guttersOf(
  project: Project,
  editor: Editor
): JsonValue =
  JsonArray(
    highlightersOf(project, editor)
      .mapNotNull { highlighter ->
        val renderer = highlighter.gutterIconRenderer ?: return@mapNotNull null
        jsonObject(
          Field.MESSAGE to renderer.tooltipText.orEmpty().toJson(),
          Field.START to highlighter.startOffset.toJson()
        )
      }
  )
