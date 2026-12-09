package com.avi12.intellijsvelte.refactoring

import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.documents.DocumentSnapshot
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.rename.RenameOutcome
import com.avi12.intellijsvelte.rename.applyRename
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.codeInsight.hint.HintManager
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.ui.Messages
import com.intellij.openapi.util.TextRange
import com.intellij.openapi.vfs.VirtualFile
import java.util.concurrent.TimeUnit

private const val ANSWER_TIMEOUT_SECONDS = 10L

/** The refactorings of the caret, which need no selection. */
private val CARET_ACTIONS = setOf(RefactoringAction.MOVE, RefactoringAction.CHANGE_SIGNATURE)

/** What the dialog starts with: the file to move from, or the line whose signature changes. */
private fun initialInput(
  editor: Editor,
  action: RefactoringAction
): String {
  val document = editor.document
  return when (action) {
    RefactoringAction.MOVE -> {
      FileDocumentManager
        .getInstance()
        .getFile(document)
        ?.path
        .orEmpty()
    }

    RefactoringAction.CHANGE_SIGNATURE -> {
      val line = document.getLineNumber(editor.caretModel.offset)
      document.getText(TextRange(document.getLineStartOffset(line), document.getLineEndOffset(line))).trim()
    }

    else -> {
      ""
    }
  }
}

/** The languages any refactoring entrypoint names. */
internal fun refactoringLanguages(): Set<String> =
  LanguageKind.REFACTORING.providers.flatMapTo(mutableSetOf()) { it.settings.member(Field.LANGUAGES).stringsOrEmpty() }

/** The first refactoring entrypoint that covers the file and has [action]. */
internal fun refactoringFor(
  project: Project,
  file: VirtualFile,
  action: RefactoringAction
): ProviderSpec? =
  LanguageKind.REFACTORING.covering(project, file.name).firstOrNull {
    action.wireName in it.settings.member(Field.ACTIONS).stringsOrEmpty()
  }

/** One refactoring being asked: where, of which entrypoint, over what and with which name. */
private data class RefactoringCall(
  val editor: Editor,
  val spec: ProviderSpec,
  val snapshot: DocumentSnapshot,
  val action: RefactoringAction,
  val range: TextRange,
  val name: String = ""
)

/**
 * Asks for the edits of one refactoring and makes them as one undo step; an answer for a document edited
 * since is dropped. The UI thread never waits.
 */
private fun request(call: RefactoringCall) {
  val editor = call.editor
  val snapshot = call.snapshot
  val project = editor.project ?: return
  val extras =
    mapOf(
      Field.ACTION to call.action.wireName.toJson(),
      Field.START to call.range.startOffset.toJson(),
      Field.END to call.range.endOffset.toJson(),
      Field.NAME to call.name.toJson()
    )
  NodeQuery
    .request(project, MessageType.REFACTOR, snapshot.toRequest(call.spec.provider, editor.caretModel.offset, extras))
    .orTimeout(ANSWER_TIMEOUT_SECONDS, TimeUnit.SECONDS)
    .whenComplete { answer, _ ->
      ApplicationManager.getApplication().invokeLater({
        val isStale = editor.isDisposed || editor.document.text != snapshot.text
        if (!isStale) {
          val outcome = answer?.let(RenameOutcome::parse)
          val failure =
            when (outcome) {
              null -> "The plugin did not answer the refactoring"
              is RenameOutcome.Refused -> outcome.reason
              is RenameOutcome.Edits -> applyRename(project, editor.document, outcome.edits, call.action.title)
            }
          failure?.let { HintManager.getInstance().showErrorHint(editor, it) }
        }
      }, project.disposed)
    }
}

/** Carries out [action] at the editor's selection or caret, asking for a name when it extracts. On the UI thread. */
internal fun refactor(
  project: Project,
  editor: Editor,
  action: RefactoringAction
) {
  val file = FileDocumentManager.getInstance().getFile(editor.document) ?: return
  val spec = refactoringFor(project, file, action)
  val isUncovered = spec == null
  if (isUncovered) {
    HintManager.getInstance().showErrorHint(editor, "${action.title} is not available here")
    return
  }
  val snapshot = DocumentSnapshot.of(file, editor.document)
  val selection = editor.selectionModel
  val range = TextRange(selection.selectionStart, selection.selectionEnd)
  val call = RefactoringCall(editor, spec, snapshot, action, range)
  val prompt = action.prompt
  val isUnprompted = prompt == null
  if (isUnprompted) {
    request(call)
    return
  }
  val isExtraction = action !in CARET_ACTIONS
  val hasNothingToExtract = isExtraction && range.isEmpty
  if (hasNothingToExtract) {
    HintManager.getInstance().showErrorHint(editor, "Select what to extract")
    return
  }
  val name = Messages.showInputDialog(project, prompt, action.title, null, initialInput(editor, action), null)
  val isDropped = name.isNullOrBlank() || editor.document.text != snapshot.text
  if (isDropped) {
    return
  }
  request(call.copy(name = name.orEmpty()))
}
