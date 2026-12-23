package com.avi12.intellijsvelte.diagnostics

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.codeInsight.intention.preview.IntentionPreviewInfo
import com.intellij.codeInspection.ProblemDescriptor
import com.intellij.codeInspection.ProblemDescriptorBase
import com.intellij.codeInspection.SuppressQuickFix
import com.intellij.lang.LanguageCommenters
import com.intellij.openapi.project.Project
import com.intellij.psi.PsiDocumentManager
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiFile

private const val DEFAULT_COMMENT = "//"

/** How the file's language writes a comment: a line comment, or a block one for a language without it. */
private fun commentOf(file: PsiFile): Pair<String, String> {
  val commenter = LanguageCommenters.INSTANCE.forLanguage(file.viewProvider.baseLanguage)
  commenter?.lineCommentPrefix?.let { return it.trim() to "" }
  val prefix = commenter?.blockCommentPrefix ?: return DEFAULT_COMMENT to ""
  return prefix to commenter.blockCommentSuffix.orEmpty()
}

/** "Suppress for line" and "Suppress for file" under a problem of the app's inspections. */
internal class SuppressDiagnostic(
  private val shortName: String,
  private val isWholeFile: Boolean
) : SuppressQuickFix,
  HostExtension {
  override fun getName(): String =
    if (isWholeFile) {
      "Suppress for file"
    } else {
      "Suppress for line"
    }

  override fun getFamilyName(): String = name

  override fun isAvailable(
    project: Project,
    context: PsiElement
  ): Boolean = context.isValid

  override fun isSuppressAll(): Boolean = false

  override fun applyFix(
    project: Project,
    descriptor: ProblemDescriptor
  ) {
    val element = descriptor.psiElement ?: return
    val file = element.containingFile ?: return
    val document = file.viewProvider.document ?: return
    val offset = (descriptor as? ProblemDescriptorBase)?.textRange?.startOffset ?: element.textRange.startOffset
    val edit = Suppression.insertion(document.immutableCharSequence, offset, shortName, commentOf(file), isWholeFile)
    document.insertString(edit.start, edit.text)
    PsiDocumentManager.getInstance(project).commitDocument(document)
  }

  override fun generatePreview(
    project: Project,
    previewDescriptor: ProblemDescriptor
  ): IntentionPreviewInfo = IntentionPreviewInfo.EMPTY
}
