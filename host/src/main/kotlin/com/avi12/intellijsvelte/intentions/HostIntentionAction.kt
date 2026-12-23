package com.avi12.intellijsvelte.intentions

import com.avi12.intellijsvelte.PRODUCT_NAME
import com.avi12.intellijsvelte.diagnostics.TextEditFix
import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.codeInsight.intention.IntentionAction
import com.intellij.codeInsight.intention.IntentionActionWithOptions
import com.intellij.codeInsight.intention.preview.IntentionPreviewInfo
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.project.Project
import com.intellij.psi.PsiFile

private const val FAMILY = PRODUCT_NAME

private fun OfferedIntentions?.actions(): List<TextEditFix> =
  this?.let { offered -> offered.fixes.map { TextEditFix(it, offered.question.version) } }.orEmpty()

/**
 * The Alt+Enter entry of the app's intentions: the first intention the app returned is the entry and the others are
 * its options.
 *
 * The platform has one of these for every project and thread, so it holds nothing. Off the UI thread [isAvailable]
 * asks the app and keeps the answer in the project's [IntentionAnswers]; on it, where the platform asks once more
 * before it invokes the entry, that answer is read back. [invoke] and [generatePreview] find it by the text and caret
 * they are given. [getText] and [getOptions] are given nothing, so they answer for the [isAvailable] their thread
 * called before them: the platform reads both right after it, and keeps the text for as long as it shows the menu.
 */
class HostIntentionAction :
  IntentionAction,
  IntentionActionWithOptions,
  HostExtension {
  override fun getText(): String = offeredToThread().firstOrNull()?.text ?: familyName

  override fun getFamilyName(): String = FAMILY

  // Each fix opens its own command, which may edit other files
  override fun startInWriteAction(): Boolean = false

  override fun isAvailable(
    project: Project,
    editor: Editor?,
    file: PsiFile?
  ): Boolean {
    val offered = IntentionPlace.of(editor, file)?.let { AppIntentions.at(project, it) }
    service<IntentionsOfThread>().offered.keep(offered)
    return offered.actions().isNotEmpty()
  }

  override fun invoke(
    project: Project,
    editor: Editor?,
    file: PsiFile?
  ) {
    entryAt(project, editor, file)?.invoke(project, editor, file)
  }

  override fun getOptions(): List<IntentionAction> = offeredToThread().drop(1)

  /** The preview of the menu entry; the options under it are fixes that preview themselves. */
  override fun generatePreview(
    project: Project,
    editor: Editor,
    file: PsiFile
  ): IntentionPreviewInfo =
    entryAt(project, editor, file)?.generatePreview(project, editor, file) ?: IntentionPreviewInfo.EMPTY

  private fun offeredToThread(): List<TextEditFix> {
    val offered = service<IntentionsOfThread>().offered.get()
    return offered.actions()
  }

  /** The entry as it was offered for exactly this text and caret; null once either has changed. */
  private fun entryAt(
    project: Project,
    editor: Editor?,
    file: PsiFile?
  ): TextEditFix? {
    val question = IntentionPlace.of(editor, file)?.question ?: return null
    val offered = project.service<IntentionAnswers>().of(question)
    return offered.actions().firstOrNull()
  }
}
