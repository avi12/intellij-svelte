package com.avi12.intellijsvelte.intentions

import com.avi12.intellijsvelte.diagnostics.AskedDocument
import com.avi12.intellijsvelte.diagnostics.DiagnosticFix
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.documents.DocumentSnapshot
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.Document
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.psi.PsiFile

/** The text and the caret a call is about. */
internal class IntentionPlace(
  val file: VirtualFile,
  val document: Document,
  offset: Int
) {
  val question = IntentionsQuestion(file, document.modificationStamp, offset.coerceIn(0, document.textLength))

  companion object {
    /** Null when the call is about no document. Needs read access. */
    fun of(
      editor: Editor?,
      psiFile: PsiFile?
    ): IntentionPlace? {
      // A preview runs on a copy, with a copy of the caret; the question was about the original
      val original = psiFile?.originalFile
      val file = original?.virtualFile
      val document = original?.viewProvider?.document
      val isNowhere = editor == null || file == null || document == null
      if (isNowhere) {
        return null
      }
      return IntentionPlace(file, document, editor.caretModel.offset)
    }
  }
}

/** What a project's app offers at a place. Intentions are never trusted to fit the document: see [DiagnosticFix.of]. */
internal object AppIntentions {
  private const val TIMEOUT_MS = 1000L

  /**
   * Off the UI thread, asks the app and waits; on it, only what the app has already said. Null when it never spoke of
   * this text and caret, or has no provider for the file. Needs read access.
   */
  fun at(
    project: Project,
    place: IntentionPlace
  ): OfferedIntentions? {
    val specs = LanguageKind.INTENTIONS.covering(project, place.file.path)
    if (specs.isEmpty()) {
      return null
    }
    val isOnUiThread = ApplicationManager.getApplication().isDispatchThread
    if (!isOnUiThread) {
      ask(project, place, specs)
    }
    return project.service<IntentionAnswers>().of(place.question)
  }

  private fun ask(
    project: Project,
    place: IntentionPlace,
    specs: List<ProviderSpec>
  ) {
    val answers = project.service<IntentionAnswers>()
    val turn = answers.nextTurn()
    val snapshot = DocumentSnapshot.of(place.file, place.document)
    val asked = specs.map { NodeQuery.ask(project, LanguageKind.INTENTIONS, it, snapshot, place.question.caret) }
    val arrived = asked.mapNotNull { NodeQuery.await(it, TIMEOUT_MS) }
    // An app that is late leaves what it said about the same text and caret before
    if (arrived.isNotEmpty()) {
      val document = AskedDocument(snapshot.path, snapshot.text.length)
      answers.keep(OfferedIntentions(place.question, turn, arrived.flatMap { parse(it, document) }))
    }
  }

  private fun parse(
    answer: JsonValue,
    asked: AskedDocument
  ): List<DiagnosticFix> = answer.itemsOrEmpty().mapNotNull { DiagnosticFix.of(it, asked) }
}
