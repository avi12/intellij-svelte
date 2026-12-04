package com.avi12.intellijsvelte.rename

import com.avi12.intellijsvelte.documents.TextEdit
import com.avi12.intellijsvelte.documents.TextEdits
import com.avi12.intellijsvelte.documents.findFile
import com.intellij.openapi.command.WriteCommandAction
import com.intellij.openapi.editor.Document
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.ReadonlyStatusHandler

/** The edits of one file, checked against its text and ordered to be applied one by one. */
private class DocumentChange(
  val document: Document,
  val edits: List<TextEdit>
)

private fun changeOf(
  project: Project,
  document: Document,
  edits: List<TextEdit>
): DocumentChange? {
  val ordered = runCatching { TextEdits.backToFront(edits, document.textLength) }.getOrNull() ?: return null
  val isWritable = ReadonlyStatusHandler.ensureDocumentWritable(project, document)
  return DocumentChange(document, ordered).takeIf { isWritable }
}

/**
 * Applies a rename's edits to every file they name, as one command and so one step to undo. Nothing is changed when
 * any file is missing or read-only, or an edit does not fit it. On the UI thread.
 *
 * @return What went wrong, or null.
 */
internal fun applyRename(
  project: Project,
  current: Document,
  edits: List<FileEdit>,
  commandName: String
): String? {
  val changes =
    edits.groupBy { it.path }.map { (path, group) ->
      val isCurrent = path == null
      val document =
        if (isCurrent) {
          current
        } else {
          findFile(path)?.let { FileDocumentManager.getInstance().getDocument(it) }
            ?: return "No such file: $path"
        }
      changeOf(project, document, group.map { it.edit })
        ?: return "The edits of ${path ?: "this file"} do not fit it, or it is read-only"
    }
  WriteCommandAction.runWriteCommandAction(project, commandName, null, {
    for (change in changes) {
      for (edit in change.edits) {
        change.document.replaceString(edit.start, edit.end, edit.text)
      }
    }
  })
  return null
}
