package com.avi12.intellijsvelte.surround

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.coveredPath
import com.avi12.intellijsvelte.language.documents.DocumentSnapshot
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.postfix.PostfixExpansion
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.lang.surroundWith.Surrounder
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.command.WriteCommandAction
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.TextRange
import com.intellij.psi.PsiElement
import java.util.concurrent.TimeUnit

private const val ANSWER_TIMEOUT_SECONDS = 10L

/**
 * One template of a surround entrypoint. The platform calls it in a write action on the UI thread, so the app is asked
 * from there and its text replaces the selection in a command of its own, if the file is still as it was.
 */
internal class HostSurrounder(
  private val spec: ProviderSpec,
  private val key: String,
  private val description: String
) : Surrounder,
  HostExtension {
  override fun getTemplateDescription(): String = description

  override fun isApplicable(elements: Array<out PsiElement>): Boolean {
    val file = elements.firstOrNull()?.containingFile ?: return false
    return spec in LanguageKind.SURROUND.covering(file.project, file.coveredPath)
  }

  override fun surroundElements(
    project: Project,
    editor: Editor,
    elements: Array<out PsiElement>
  ): TextRange? {
    val document = editor.document
    val file = FileDocumentManager.getInstance().getFile(document) ?: return null
    val range = TextRange(editor.selectionModel.selectionStart, editor.selectionModel.selectionEnd)
    val snapshot = DocumentSnapshot.of(file, document)
    val extras =
      mapOf(
        Field.KEY to key.toJson(),
        Field.START to range.startOffset.toJson(),
        Field.EXPRESSION to range.substring(snapshot.text).toJson()
      )
    NodeQuery
      .request(project, MessageType.EXPAND_SURROUND, snapshot.toRequest(spec.provider, range.endOffset, extras))
      .orTimeout(ANSWER_TIMEOUT_SECONDS, TimeUnit.SECONDS)
      .whenComplete { answer, _ ->
        val expansion = answer?.let(PostfixExpansion::parse) ?: return@whenComplete
        val insertions = SurroundInsertion.parseAll(answer)
        ApplicationManager.getApplication().invokeLater({
          val isStale = editor.isDisposed || document.text != snapshot.text
          if (!isStale) {
            WriteCommandAction.runWriteCommandAction(project, description, null, {
              document.replaceString(range.startOffset, range.endOffset, expansion.text)
              val shift = SurroundInsertion.apply(document, insertions, range.startOffset)
              editor.selectionModel.removeSelection()
              editor.caretModel.moveToOffset(range.startOffset + shift + expansion.caret)
            })
          }
        }, project.disposed)
      }
    return null
  }
}
