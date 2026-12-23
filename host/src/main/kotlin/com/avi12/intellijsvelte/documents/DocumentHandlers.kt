package com.avi12.intellijsvelte.documents

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.ide.SessionResources
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireInt
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.application.EDT
import com.intellij.openapi.application.readAction
import com.intellij.openapi.command.WriteCommandAction
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.editor.LogicalPosition
import com.intellij.openapi.editor.ScrollType
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.fileEditor.OpenFileDescriptor
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.text.StringUtil
import com.intellij.openapi.vfs.ReadonlyStatusHandler
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

private const val DEFAULT_COMMAND_NAME = "Edit"

/** Runs inside a read action. */
private fun readDocument(data: JsonValue): JsonValue {
  val file = findFile(data.requireString(Field.PATH)) ?: return JsonNull
  val document = FileDocumentManager.getInstance().getDocument(file) ?: return JsonNull
  return jsonObject(
    Field.TEXT to document.text.toJson(),
    Field.VERSION to versionOf(document),
    Field.LANGUAGE_ID to languageIdOf(file).toJson()
  )
}

internal fun editOf(value: JsonValue): TextEdit =
  TextEdit(
    value.requireInt(Field.START),
    value.requireInt(Field.END),
    StringUtil.convertLineSeparators(value.requireString(Field.TEXT))
  )

private suspend fun applyEdits(
  project: Project,
  data: JsonValue
): JsonValue {
  val path = data.requireString(Field.PATH)
  val file = requireFile(path)
  val edits = data.member(Field.EDITS).itemsOrEmpty().map(::editOf)
  val commandName = data.member(Field.COMMAND_NAME).stringOrNull() ?: DEFAULT_COMMAND_NAME
  val expected = data.member(Field.VERSION).doubleOrNull()?.toLong()
  return withContext(Dispatchers.EDT) {
    val document = requireDocument(file)
    val current = document.modificationStamp
    val isCurrent = expected == null || expected == current
    check(isCurrent) {
      "Version $expected of $path is stale: the document is at version $current, read it again and recount the edits"
    }
    val ordered = TextEdits.backToFront(edits, document.textLength)
    check(ReadonlyStatusHandler.ensureDocumentWritable(project, document)) { "$path is read-only" }
    WriteCommandAction.runWriteCommandAction(project, commandName, null, {
      for (edit in ordered) {
        document.replaceString(edit.start, edit.end, edit.text)
      }
    })
    jsonObject(Field.VERSION to versionOf(document))
  }
}

private const val NEAREST_BLOCK = "nearest"
private const val START_BLOCK = "start"

/** Room kept above a line scrolled to the top, which the editor's sticky lines would otherwise cover. */
internal const val LINES_ABOVE_START = 3

private fun bringIntoView(
  editor: Editor,
  position: LogicalPosition,
  block: String?
) {
  val scrolling = editor.scrollingModel
  when (block) {
    START_BLOCK -> {
      val top = editor.logicalPositionToXY(position).y - LINES_ABOVE_START * editor.lineHeight
      scrolling.scrollVertically(top)
    }

    // MAKE_VISIBLE leaves the editor where it is when the line is already in view
    NEAREST_BLOCK -> {
      scrolling.scrollTo(position, ScrollType.MAKE_VISIBLE)
    }

    else -> {
      scrolling.scrollTo(position, ScrollType.CENTER)
    }
  }
}

private suspend fun scrollTo(
  project: Project,
  data: JsonValue
): JsonValue {
  val file = requireFile(data.requireString(Field.PATH))
  val position = LogicalPosition(data.requireInt(Field.LINE), data.member(Field.COLUMN).intOrNull() ?: 0)
  val block = data.member(Field.BLOCK).stringOrNull()
  withContext(Dispatchers.EDT) {
    val shown = textEditorsOf(project, file)
    if (shown.isEmpty()) {
      OpenFileDescriptor(project, file).navigate(false)
    }
    for (editor in shown.ifEmpty { textEditorsOf(project, file) }) {
      bringIntoView(editor, position, block)
    }
  }
  return JsonNull
}

/**
 * Any file's text by path, in an editor or not: read in a read action, changed as one undoable command (offsets
 * are UTF-16 code units, as the document counts them), scrolled into view, and watched while the app asks.
 */
internal fun documentHandlers(context: IdeContext): Map<String, IdeHandler> {
  val project = context.project
  val watcher =
    context.state.keep {
      DocumentWatcher(context).also { made -> project.service<SessionResources>().onEnd { made.watch(false) } }
    }
  return mapOf(
    MessageType.READ_DOCUMENT to { data -> readAction { readDocument(data) } },
    MessageType.APPLY_EDITS to { data -> applyEdits(project, data) },
    MessageType.SCROLL_TO to { data -> scrollTo(project, data) },
    MessageType.WATCH_DOCUMENTS to { data ->
      watcher.watch(data.member(Field.IS_WATCHING).booleanOrNull() == true)
      JsonNull
    }
  )
}
