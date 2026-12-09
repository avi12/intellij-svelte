package com.avi12.intellijsvelte.diagnostics

import com.avi12.intellijsvelte.documents.TextEdit
import com.avi12.intellijsvelte.documents.TextEdits
import com.intellij.codeInsight.intention.IntentionAction
import com.intellij.codeInsight.intention.preview.IntentionPreviewInfo
import com.intellij.codeInspection.LocalQuickFix
import com.intellij.codeInspection.ProblemDescriptor
import com.intellij.openapi.editor.Document
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.project.Project
import com.intellij.psi.PsiDocumentManager
import com.intellij.psi.PsiFile

/**
 * A fix the app offered with a problem, for the editor (Alt+Enter) and for the results of a batch run. The platform
 * runs it in one write command, so it is one step to undo. Its edits were counted in the text of [version], so it
 * does nothing once the document has changed: the next pass brings a fix for the new text.
 */
internal class TextEditFix(
  private val fix: DiagnosticFix,
  private val version: Long
) : IntentionAction,
  LocalQuickFix {
  override fun getText(): String = fix.title

  override fun getName(): String = fix.title

  override fun getFamilyName(): String = fix.title

  override fun startInWriteAction(): Boolean = true

  override fun isAvailable(
    project: Project,
    editor: Editor?,
    file: PsiFile?
  ): Boolean = file?.viewProvider?.document?.modificationStamp == version

  override fun invoke(
    project: Project,
    editor: Editor?,
    file: PsiFile?
  ) {
    file?.viewProvider?.document?.let { apply(project, it) }
  }

  override fun applyFix(
    project: Project,
    descriptor: ProblemDescriptor
  ) {
    descriptor.psiElement
      ?.containingFile
      ?.viewProvider
      ?.document
      ?.let { apply(project, it) }
  }

  override fun generatePreview(
    project: Project,
    editor: Editor,
    file: PsiFile
  ): IntentionPreviewInfo = previewOf(file, fix.edits)

  override fun generatePreview(
    project: Project,
    previewDescriptor: ProblemDescriptor
  ): IntentionPreviewInfo {
    val file = previewDescriptor.psiElement?.containingFile ?: return IntentionPreviewInfo.EMPTY
    return previewOf(file, fix.edits)
  }

  private fun apply(
    project: Project,
    document: Document
  ) {
    val isOutdated = document.modificationStamp != version
    if (isOutdated) {
      return
    }
    val ordered = runCatching { TextEdits.backToFront(fix.edits, document.textLength) }.getOrNull() ?: return
    for (edit in ordered) {
      document.replaceString(edit.start, edit.end, edit.text)
    }
    PsiDocumentManager.getInstance(project).commitDocument(document)
  }
}

/** The preview is a diff of the file's text with the edits made, since [file] is a copy no edit can run on. */
private fun previewOf(
  file: PsiFile,
  edits: List<TextEdit>
): IntentionPreviewInfo {
  val text = file.text
  val changed = TextEdits.applied(text, edits) ?: return IntentionPreviewInfo.EMPTY
  return IntentionPreviewInfo.CustomDiff(file.fileType, text, changed)
}
