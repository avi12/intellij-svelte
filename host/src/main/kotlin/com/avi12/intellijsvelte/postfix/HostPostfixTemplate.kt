package com.avi12.intellijsvelte.postfix

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.coveredPath
import com.avi12.intellijsvelte.language.documents.DocumentSnapshot
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.codeInsight.template.postfix.templates.PostfixTemplate
import com.intellij.codeInsight.template.postfix.templates.PostfixTemplateProvider
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.command.WriteCommandAction
import com.intellij.openapi.editor.Document
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.project.Project
import com.intellij.psi.PsiElement
import java.util.concurrent.TimeUnit

private const val ANSWER_TIMEOUT_SECONDS = 10L

/** The expression a chosen template is expanding: where it is and what the document read when the app was asked. */
private class PendingExpansion(
  val editor: Editor,
  val snapshot: DocumentSnapshot,
  val start: Int,
  val end: Int
)

/**
 * One `key` of a postfix entrypoint. Whether it applies is decided here, since the platform asks on the UI thread;
 * the text comes from the app afterwards and replaces the expression in a command of its own, if the file is still
 * as it was. The platform has removed `.key` by then, so a template with no answer puts it back.
 */
internal class HostPostfixTemplate(
  private val spec: ProviderSpec,
  private val declaration: PostfixDeclaration,
  private val languages: Set<String>,
  owner: PostfixTemplateProvider
) : PostfixTemplate(
    "intellij-svelte.${spec.provider}.${declaration.key}",
    declaration.key,
    ".${declaration.key}",
    declaration.example,
    owner
  ),
  HostExtension {
  override fun calcDescription(): String = declaration.description ?: declaration.example

  override fun isApplicable(
    context: PsiElement,
    copyDocument: Document,
    newOffset: Int
  ): Boolean {
    val file = context.containingFile ?: return false
    val isCovered =
      generateSequence(file.language) { it.baseLanguage }.any { it.id in languages } &&
        spec in LanguageKind.POSTFIX.covering(file.project, file.coveredPath)
    return isCovered && expressionStart(copyDocument.immutableCharSequence, newOffset) != null
  }

  override fun expand(
    context: PsiElement,
    editor: Editor
  ) {
    val project = editor.project ?: return
    val document = editor.document
    val file = FileDocumentManager.getInstance().getFile(document) ?: return
    val end = editor.caretModel.offset
    val start = expressionStart(document.immutableCharSequence, end) ?: return
    val pending = PendingExpansion(editor, DocumentSnapshot.of(file, document), start, end)
    val extras =
      mapOf(
        Field.KEY to declaration.key.toJson(),
        Field.START to start.toJson(),
        Field.EXPRESSION to
          pending.snapshot.text
            .substring(start, end)
            .toJson()
      )
    NodeQuery
      .request(project, MessageType.EXPAND_POSTFIX, pending.snapshot.toRequest(spec.provider, end, extras))
      .orTimeout(ANSWER_TIMEOUT_SECONDS, TimeUnit.SECONDS)
      .whenComplete { answer, _ ->
        val expansion = answer?.let(PostfixExpansion::parse)
        ApplicationManager.getApplication().invokeLater({ finish(project, pending, expansion) }, project.disposed)
      }
  }

  private fun finish(
    project: Project,
    pending: PendingExpansion,
    expansion: PostfixExpansion?
  ) {
    val document = pending.editor.document
    val isStale = pending.editor.isDisposed || document.text != pending.snapshot.text
    if (isStale) {
      return
    }
    WriteCommandAction.runWriteCommandAction(project, presentableName, null, {
      val isUnanswered = expansion == null
      val caret =
        if (isUnanswered) {
          val removed = ".${declaration.key}"
          document.insertString(pending.end, removed)
          pending.end + removed.length
        } else {
          document.replaceString(pending.start, pending.end, expansion.text)
          pending.start + expansion.caret
        }
      pending.editor.caretModel.moveToOffset(caret)
    })
  }
}
