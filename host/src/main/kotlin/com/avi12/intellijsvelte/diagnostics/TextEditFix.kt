package com.avi12.intellijsvelte.diagnostics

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

  /** The edits are offsets in the real document, so a preview on a copy of the file has nothing to show. */
  override fun generatePreview(
    project: Project,
    editor: Editor,
    file: PsiFile
  ): IntentionPreviewInfo = IntentionPreviewInfo.EMPTY

  override fun generatePreview(
    project: Project,
    previewDescriptor: ProblemDescriptor
  ): IntentionPreviewInfo = IntentionPreviewInfo.EMPTY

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
