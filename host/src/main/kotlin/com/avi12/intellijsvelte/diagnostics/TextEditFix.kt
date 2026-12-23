package com.avi12.intellijsvelte.diagnostics

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.codeInsight.intention.IntentionAction
import com.intellij.codeInsight.intention.preview.IntentionPreviewInfo
import com.intellij.codeInspection.LocalQuickFix
import com.intellij.codeInspection.ProblemDescriptor
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.fileEditor.FileEditorManager
import com.intellij.openapi.project.Project
import com.intellij.psi.PsiFile

/**
 * A fix the app offered with a problem, or an intention, for the editor (Alt+Enter) and for the results of a batch
 * run. Its edits, in every file they touch, are one undoable command (global when it edits other files); then the
 * caret goes to its selection and the app runs its command. The asked file's edits were counted in the text of
 * [version], so it does nothing once that document has changed: the next pass brings a fix for the new text.
 */
internal class TextEditFix(
  private val fix: DiagnosticFix,
  private val version: Long
) : IntentionAction,
  LocalQuickFix,
  HostExtension {
  override fun getText(): String = fix.title

  override fun getName(): String = fix.title

  override fun getFamilyName(): String = fix.title

  // The command opens itself, so it can make the edits of other files and place the caret once they are done
  override fun startInWriteAction(): Boolean = false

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
    file?.viewProvider?.document?.let { FixApplier.apply(project, FixRun(fix, version, it, editor)) }
  }

  override fun applyFix(
    project: Project,
    descriptor: ProblemDescriptor
  ) {
    val document =
      descriptor.psiElement
        ?.containingFile
        ?.viewProvider
        ?.document ?: return
    val editor = project.service<FileEditorManager>().selectedTextEditor?.takeIf { it.document == document }
    FixApplier.apply(project, FixRun(fix, version, document, editor))
  }

  override fun generatePreview(
    project: Project,
    editor: Editor,
    file: PsiFile
  ): IntentionPreviewInfo = FixApplier.preview(fix, file)

  override fun generatePreview(
    project: Project,
    previewDescriptor: ProblemDescriptor
  ): IntentionPreviewInfo {
    val file = previewDescriptor.psiElement?.containingFile ?: return IntentionPreviewInfo.EMPTY
    return FixApplier.preview(fix, file)
  }
}
