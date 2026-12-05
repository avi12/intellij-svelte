package com.avi12.intellijsvelte.documents

import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonValue
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.Document
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.fileEditor.FileEditorManager
import com.intellij.openapi.fileEditor.TextEditor
import com.intellij.openapi.fileTypes.LanguageFileType
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.LocalFileSystem
import com.intellij.openapi.vfs.VirtualFile

internal fun findFile(path: String): VirtualFile? = LocalFileSystem.getInstance().refreshAndFindFileByPath(path)

internal fun requireFile(path: String): VirtualFile = findFile(path) ?: error("No such file: $path")

/** The document of a file, loaded when no editor shows it. Needs read access. */
internal fun requireDocument(file: VirtualFile): Document =
  FileDocumentManager.getInstance().getDocument(file) ?: error("${file.path} has no text")

/** The version of a document's text: it changes with every change to the text. */
internal fun versionOf(document: Document): JsonValue = JsonNumber(document.modificationStamp.toDouble())

/** The IDE's name for the language of a file, or for its file type when that has no language, in lower case. */
internal fun languageIdOf(file: VirtualFile): String {
  val type = file.fileType
  return ((type as? LanguageFileType)?.language?.id ?: type.name).lowercase()
}

/** The text editors showing a file, the selected one first. Used on the UI thread. */
internal fun textEditorsOf(
  project: Project,
  file: VirtualFile
): List<Editor> {
  val manager = project.service<FileEditorManager>()
  val editors = manager.getAllEditors(file).filterIsInstance<TextEditor>().map { it.editor }
  val selected = manager.selectedTextEditor
  return editors.sortedByDescending { it === selected }
}
