package com.avi12.intellijsvelte.rename

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.documents.DocumentSnapshot
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.codeInsight.hint.HintManager
import com.intellij.ide.TitledHandler
import com.intellij.openapi.actionSystem.CommonDataKeys
import com.intellij.openapi.actionSystem.DataContext
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.ui.Messages
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiFile
import com.intellij.refactoring.rename.RenameHandler
import java.util.concurrent.TimeUnit

private const val ANSWER_TIMEOUT_SECONDS = 10L
private const val TITLE = "Rename"

/** One rename in progress: where it was asked and what the document read then. */
private class RenameSession(
  val project: Project,
  val editor: Editor,
  val spec: ProviderSpec,
  val snapshot: DocumentSnapshot,
  val offset: Int
) {
  val isStale: Boolean get() = project.isDisposed || editor.isDisposed || editor.document.text != snapshot.text

  fun hint(text: String) = HintManager.getInstance().showErrorHint(editor, text)

  /** Asks the app, and hands its answer (null when it gave none) to [then] on the UI thread. */
  fun ask(
    messageType: String,
    extras: Map<String, JsonValue>,
    then: (JsonValue?) -> Unit
  ) {
    NodeQuery
      .request(project, messageType, snapshot.toRequest(spec.provider, offset, extras))
      .orTimeout(ANSWER_TIMEOUT_SECONDS, TimeUnit.SECONDS)
      .whenComplete { answer, _ ->
        ApplicationManager.getApplication().invokeLater({
          if (!isStale) {
            then(answer)
          }
        }, project.disposed)
      }
  }
}

private fun specFor(
  project: Project,
  file: VirtualFile
): ProviderSpec? = LanguageKind.RENAME.covering(project, file.path).firstOrNull()

private fun carryOut(
  session: RenameSession,
  edits: List<FileEdit>,
  isPreviewed: Boolean
): String? {
  val current = session.editor.document
  if (isPreviewed) {
    return previewRename(session.project, current, edits, TITLE)
  }
  return applyRename(session.project, current, edits, TITLE)
}

private fun finish(
  session: RenameSession,
  answer: JsonValue?,
  isPreviewed: Boolean
) {
  val outcome = answer?.let(RenameOutcome::parse) ?: return session.hint("The plugin did not answer the rename")
  val failure =
    when (outcome) {
      is RenameOutcome.Refused -> outcome.reason
      is RenameOutcome.Edits -> carryOut(session, outcome.edits, isPreviewed)
    }
  failure?.let(session::hint)
}

private fun askNewName(
  session: RenameSession,
  answer: JsonValue?
) {
  val target =
    answer?.let { RenameTarget.parse(it, session.snapshot.text.length) }
      ?: return session.hint("This cannot be renamed")
  val asked =
    Messages.showInputDialogWithCheckBox(
      "Rename '${target.name}' to:",
      TITLE,
      "Preview the changes",
      false,
      true,
      null,
      target.name,
      null
    )
  val newName = asked.first
  val isUnchanged = newName.isNullOrBlank() || newName == target.name
  val isDropped = isUnchanged || session.isStale
  if (isDropped) {
    return
  }
  val extras =
    mapOf(
      Field.START to target.start.toJson(),
      Field.END to target.end.toJson(),
      Field.NAME to target.name.toJson(),
      Field.NEW_NAME to newName.toJson()
    )
  session.ask(MessageType.RENAME_EDITS, extras) { finish(session, it, asked.second) }
}

/**
 * Shift+F6 in a file a rename entrypoint covers. The app is asked what is renamed and, once the user typed a name,
 * for the edits; the UI thread never waits for it, and an answer for a document edited since is dropped.
 */
class HostRenameHandler :
  RenameHandler,
  TitledHandler,
  HostExtension {
  override fun getActionTitle(): String = "Rename (intellij-svelte)"

  override fun isAvailableOnDataContext(dataContext: DataContext): Boolean {
    val project = CommonDataKeys.PROJECT.getData(dataContext)
    val file = CommonDataKeys.VIRTUAL_FILE.getData(dataContext)
    val isInEditor = CommonDataKeys.EDITOR.getData(dataContext) != null
    return isInEditor && project != null && file != null && specFor(project, file) != null
  }

  override fun invoke(
    project: Project,
    editor: Editor?,
    file: PsiFile?,
    dataContext: DataContext?
  ) {
    val shown = editor ?: return
    val virtualFile = FileDocumentManager.getInstance().getFile(shown.document) ?: return
    val spec = specFor(project, virtualFile) ?: return
    val snapshot = DocumentSnapshot.of(virtualFile, shown.document)
    val session = RenameSession(project, shown, spec, snapshot, shown.caretModel.offset)
    session.ask(MessageType.PREPARE_RENAME, emptyMap()) { askNewName(session, it) }
  }

  /** A rename of a text is asked in an editor; the Project view's selection has nothing to rename here. */
  override fun invoke(
    project: Project,
    elements: Array<out PsiElement>,
    dataContext: DataContext?
  ) = Unit
}
