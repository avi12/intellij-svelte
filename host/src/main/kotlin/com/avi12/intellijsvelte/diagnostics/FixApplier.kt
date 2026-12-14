package com.avi12.intellijsvelte.diagnostics

import com.avi12.intellijsvelte.documents.TextEdit
import com.avi12.intellijsvelte.documents.TextEdits
import com.avi12.intellijsvelte.documents.findFile
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.codeInsight.intention.preview.IntentionPreviewInfo
import com.intellij.openapi.command.WriteCommandAction
import com.intellij.openapi.editor.Document
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.LocalFileSystem
import com.intellij.psi.PsiDocumentManager
import com.intellij.psi.PsiFile

/** One use of a fix: the fix, the version its asked file's edits were counted in, that file's document and editor. */
internal class FixRun(
  val fix: DiagnosticFix,
  val version: Long,
  val document: Document,
  val editor: Editor?
)

/** One document a fix edits, with its edits in the order to make them. */
private class PlannedEdits(
  val document: Document,
  val ordered: List<TextEdit>
)

/** How a fix is made and previewed, for every place that offers one (an annotation, a batch result, an intention). */
internal object FixApplier {
  /**
   * Makes the fix's edits in every file as one undoable command (global when it edits other files), then places the
   * caret and hands the app its command. Nothing happens when the asked file changed since the fix was offered, an
   * edited file is missing or read-only, or an edit does not fit its file. On the UI thread, outside a write action.
   */
  fun apply(
    project: Project,
    run: FixRun
  ) {
    val fix = run.fix
    val isOutdated = run.document.modificationStamp != run.version
    val planned = plan(fix, run.document).takeUnless { isOutdated } ?: return
    val isWritable = planned.all { FileDocumentManager.getInstance().requestWriting(it.document, project) }
    if (!isWritable) {
      return
    }
    val command = WriteCommandAction.writeCommandAction(project).withName(fix.title)
    val scoped =
      if (fix.isMultiFile) {
        command.withGlobalUndo()
      } else {
        command
      }
    scoped.run<RuntimeException> {
      for (edits in planned) {
        edits.ordered.forEach { edits.document.replaceString(it.start, it.end, it.text) }
        PsiDocumentManager.getInstance(project).commitDocument(edits.document)
      }
    }
    fix.selection?.let { selection -> run.editor?.let { select(it, selection) } }
    val path = FileDocumentManager.getInstance().getFile(run.document)?.path
    fix.commandId?.let { commandId -> path?.let { sendFixCommand(project, commandId, it) } }
  }

  /** A diff of the asked file, which is a copy no edit can run on; or of the first other file for a fix with none. */
  fun preview(
    fix: DiagnosticFix,
    file: PsiFile
  ): IntentionPreviewInfo {
    if (fix.edits.isNotEmpty()) {
      val text = file.text
      val changed = TextEdits.applied(text, fix.edits) ?: return IntentionPreviewInfo.EMPTY
      return IntentionPreviewInfo.CustomDiff(file.fileType, text, changed)
    }
    val other = fix.otherFiles.firstOrNull() ?: return IntentionPreviewInfo.EMPTY
    val virtualFile = LocalFileSystem.getInstance().findFileByPath(other.path) ?: return IntentionPreviewInfo.EMPTY
    val text = FileDocumentManager.getInstance().getDocument(virtualFile)?.text ?: return IntentionPreviewInfo.EMPTY
    val changed = TextEdits.applied(text, other.edits) ?: return IntentionPreviewInfo.EMPTY
    return IntentionPreviewInfo.CustomDiff(virtualFile.fileType, virtualFile.name, text, changed)
  }

  /** Every document the fix edits and its edits in order, or null when one is missing or the edits do not fit it. */
  private fun plan(
    fix: DiagnosticFix,
    document: Document
  ): List<PlannedEdits>? {
    val own = PlannedEdits(document, orderedOrNull(fix.edits, document) ?: return null)
    val others =
      fix.otherFiles.map { files ->
        val other = findFile(files.path)?.let { FileDocumentManager.getInstance().getDocument(it) } ?: return null
        PlannedEdits(other, orderedOrNull(files.edits, other) ?: return null)
      }
    return listOf(own) + others
  }

  private fun orderedOrNull(
    edits: List<TextEdit>,
    document: Document
  ): List<TextEdit>? = runCatching { TextEdits.backToFront(edits, document.textLength) }.getOrNull()

  private fun select(
    editor: Editor,
    selection: FixSelection
  ) {
    val length = editor.document.textLength
    val start = selection.start.coerceIn(0, length)
    val end = selection.end.coerceIn(start, length)
    editor.caretModel.moveToOffset(end)
    editor.selectionModel.setSelection(start, end)
  }

  /** Hands the app the command of a fix that was made; never waits for it. */
  private fun sendFixCommand(
    project: Project,
    commandId: String,
    path: String
  ) {
    NodeQuery.request(
      project,
      MessageType.FIX_COMMAND,
      jsonObject(
        Field.COMMAND_ID to commandId.toJson(),
        Field.PATH to path.toJson()
      )
    )
  }
}
