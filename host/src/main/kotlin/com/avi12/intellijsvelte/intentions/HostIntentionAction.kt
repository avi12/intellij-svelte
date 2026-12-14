package com.avi12.intellijsvelte.intentions

import com.avi12.intellijsvelte.PRODUCT_NAME
import com.avi12.intellijsvelte.diagnostics.AskedDocument
import com.avi12.intellijsvelte.diagnostics.DiagnosticFix
import com.avi12.intellijsvelte.diagnostics.TextEditFix
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.documents.DocumentSnapshot
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.intellij.codeInsight.intention.IntentionAction
import com.intellij.codeInsight.intention.IntentionActionWithOptions
import com.intellij.codeInsight.intention.preview.IntentionPreviewInfo
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.project.Project
import com.intellij.psi.PsiFile

/** What the app offered at the caret the last time the menu asked: the first intention and the ones under it. */
internal class OfferedIntentions(
  val version: Long,
  val fixes: List<DiagnosticFix>
)

/**
 * The Alt+Enter entry of the app's intentions. The platform asks [isAvailable] off the UI thread, so this waits for
 * the app there; the first intention the app returned is the entry and the others are its options. Intentions are
 * read from the answer and never trusted to fit the document: see [DiagnosticFix.of].
 */
class HostIntentionAction :
  IntentionAction,
  IntentionActionWithOptions {
  @Volatile
  private var offered: OfferedIntentions? = null

  override fun getText(): String = offered?.fixes?.firstOrNull()?.title ?: familyName

  override fun getFamilyName(): String = FAMILY

  // Each fix opens its own command, which may edit other files
  override fun startInWriteAction(): Boolean = false

  override fun isAvailable(
    project: Project,
    editor: Editor?,
    file: PsiFile?
  ): Boolean {
    val isOnUiThread = ApplicationManager.getApplication().isDispatchThread
    val virtualFile = file?.originalFile?.virtualFile
    val document = file?.viewProvider?.document
    val isUnanswerable = isOnUiThread || editor == null || virtualFile == null || document == null
    if (isUnanswerable) {
      return false
    }
    val specs = LanguageKind.INTENTIONS.covering(project, virtualFile.path)
    if (specs.isEmpty()) {
      return false
    }
    val snapshot = DocumentSnapshot.of(virtualFile, document)
    val caret = editor.caretModel.offset.coerceIn(0, snapshot.text.length)
    val answers = specs.map { NodeQuery.ask(project, LanguageKind.INTENTIONS, it, snapshot, caret) }
    val asked = AskedDocument(snapshot.path, snapshot.text.length)
    val fixes = answers.flatMap { answer -> NodeQuery.await(answer, TIMEOUT_MS)?.let { parse(it, asked) }.orEmpty() }
    offered = fixes.takeIf { it.isNotEmpty() }?.let { OfferedIntentions(snapshot.version, it) }
    return offered != null
  }

  override fun invoke(
    project: Project,
    editor: Editor?,
    file: PsiFile?
  ) {
    val current = offered ?: return
    current.fixes.firstOrNull()?.let { TextEditFix(it, current.version).invoke(project, editor, file) }
  }

  override fun getOptions(): List<IntentionAction> {
    val current = offered ?: return emptyList()
    return current.fixes.drop(1).map { TextEditFix(it, current.version) }
  }

  /** The preview of the menu entry; the options under it are fixes that preview themselves. */
  override fun generatePreview(
    project: Project,
    editor: Editor,
    file: PsiFile
  ): IntentionPreviewInfo {
    val current = offered ?: return IntentionPreviewInfo.EMPTY
    val first = current.fixes.firstOrNull() ?: return IntentionPreviewInfo.EMPTY
    return TextEditFix(first, current.version).generatePreview(project, editor, file)
  }

  private fun parse(
    answer: JsonValue,
    asked: AskedDocument
  ): List<DiagnosticFix> = answer.itemsOrEmpty().mapNotNull { DiagnosticFix.of(it, asked) }

  private companion object {
    const val TIMEOUT_MS = 1000L
    const val FAMILY = PRODUCT_NAME
  }
}
