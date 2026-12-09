package com.avi12.intellijsvelte.typing

import com.avi12.intellijsvelte.documents.languageIdOf
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.documents.DocumentSnapshot
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.ModalityState
import com.intellij.openapi.command.WriteCommandAction
import com.intellij.openapi.components.Service
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.project.Project
import com.intellij.psi.PsiFile
import com.intellij.util.concurrency.AppExecutorUtil

/** Asks `onTyped` after a keystroke, and makes its edits when the document is still as it was sent. */
@Service(Service.Level.PROJECT)
internal class TypedRequests(
  private val project: Project
) {
  // One thread, so the app gets the keystrokes in their order and aborts the older one, never the newer
  private val sender = AppExecutorUtil.createBoundedApplicationPoolExecutor("intellij-svelte typing", 1)

  /** UI thread. Returns at once. */
  fun typed(
    editor: Editor,
    file: PsiFile,
    asked: List<ProviderSpec>,
    character: Char
  ) {
    val virtualFile = file.originalFile.virtualFile ?: return
    // After the keystroke's command, so what the IDE adds by itself is part of the text that is sent
    ApplicationManager.getApplication().invokeLater({
      if (!editor.isDisposed) {
        val version = editor.document.modificationStamp
        val text = editor.document.immutableCharSequence
        val offset = editor.caretModel.offset
        val languageId = languageIdOf(virtualFile)
        sender.execute {
          val snapshot = DocumentSnapshot(virtualFile.path, languageId, text.toString(), version)
          asked.forEach { send(editor, it, snapshot, offset, character) }
        }
      }
    }, project.disposed)
  }

  private fun send(
    editor: Editor,
    spec: ProviderSpec,
    snapshot: DocumentSnapshot,
    offset: Int,
    character: Char
  ) {
    val request = snapshot.toRequest(spec.provider, offset, mapOf(Field.TYPED to character.toString().toJson()))
    NodeQuery.request(project, MessageType.TYPED, request).thenAccept { answer ->
      val modality = ModalityState.stateForComponent(editor.component)
      ApplicationManager.getApplication().invokeLater({
        if (!editor.isDisposed) {
          val document = editor.document
          val edits = TypedEdits.applicable(answer, snapshot.version, document.modificationStamp, document.textLength)
          val canApply = edits.isNotEmpty() && document.isWritable
          if (canApply) {
            WriteCommandAction.runWriteCommandAction(project, "Typing", null, {
              edits.forEach { document.replaceString(it.start, it.end, it.text) }
            })
          }
        }
      }, modality, project.disposed)
    }
  }
}
