package com.avi12.intellijsvelte.editor

import com.avi12.intellijsvelte.gate.ProjectGateService
import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonBoolean
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.application.EDT
import com.intellij.openapi.application.readAction
import com.intellij.openapi.command.WriteCommandAction
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.fileEditor.FileEditorManager
import com.intellij.openapi.fileEditor.OpenFileDescriptor
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.LocalFileSystem
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

private suspend fun activeEditor(project: Project): Editor? =
  withContext(Dispatchers.EDT) { project.service<FileEditorManager>().selectedTextEditor }

private fun stateOf(editor: Editor): JsonValue {
  if (editor.isDisposed) {
    return JsonNull
  }
  val selection = editor.selectionModel
  val caret = editor.caretModel.logicalPosition
  return jsonObject(
    Field.PATH to editor.virtualFile?.path.toJson(),
    Field.TEXT to editor.document.text.toJson(),
    Field.SELECTED_TEXT to selection.selectedText.orEmpty().toJson(),
    Field.SELECTION_START to selection.selectionStart.toJson(),
    Field.SELECTION_END to selection.selectionEnd.toJson(),
    Field.LINE to caret.line.toJson(),
    Field.COLUMN to caret.column.toJson()
  )
}

private suspend fun openFile(
  project: Project,
  data: JsonValue
): JsonValue {
  val path = data.requireString(Field.PATH)
  val file = LocalFileSystem.getInstance().refreshAndFindFileByPath(path) ?: error("No such file: $path")
  val line = data.member(Field.LINE).intOrNull()
  val column = data.member(Field.COLUMN).intOrNull() ?: 0
  val descriptor = line?.let { OpenFileDescriptor(project, file, it, column) } ?: OpenFileDescriptor(project, file)
  val isFocused = data.member(Field.IS_FOCUSED).booleanOrNull() != false
  withContext(Dispatchers.EDT) { descriptor.navigate(isFocused) }
  return JsonNull
}

private suspend fun replaceSelection(
  project: Project,
  data: JsonValue
): JsonValue {
  val text = data.requireString(Field.TEXT)
  withContext(Dispatchers.EDT) {
    val editor = project.service<FileEditorManager>().selectedTextEditor ?: error("No text editor is active")
    WriteCommandAction.runWriteCommandAction(project) {
      val selection = editor.selectionModel
      editor.document.replaceString(selection.selectionStart, selection.selectionEnd, text)
    }
  }
  return JsonNull
}

/**
 * Opening files, the active text editor (read in a read action, changed in a write command; lines count from 0),
 * and what the project is.
 */
internal fun editorHandlers(context: IdeContext): Map<String, IdeHandler> {
  val project = context.project
  return mapOf(
    MessageType.OPEN_FILE to { data -> openFile(project, data) },
    MessageType.READ_EDITOR to { activeEditor(project)?.let { editor -> readAction { stateOf(editor) } } ?: JsonNull },
    MessageType.REPLACE_SELECTION to { data -> replaceSelection(project, data) },
    MessageType.IS_PROJECT_ACTIVE to { JsonBoolean(project.service<ProjectGateService>().isActive) },
    MessageType.READ_PROJECT_INFO to {
      jsonObject(Field.NAME to project.name.toJson(), Field.BASE_PATH to project.basePath.toJson())
    }
  )
}
