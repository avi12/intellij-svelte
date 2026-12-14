package com.avi12.intellijsvelte.editoractions

import com.avi12.intellijsvelte.documents.languageIdOf
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.documents.DocumentSnapshot
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.typing.TypedEdits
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

/**
 * Asks the providers' `joinLines`, `smartEnter` or `paste` once the IDE's own action is done, and makes their edits
 * when the document is still as it was sent: what the user typed since is never overwritten.
 */
@Service(Service.Level.PROJECT)
internal class EditorActionRequests(
  private val project: Project
) {
  // One thread, so the app gets the actions in their order
  private val sender = AppExecutorUtil.createBoundedApplicationPoolExecutor("intellij-svelte editor actions", 1)

  /** UI thread; returns at once. [start] is where a paste began; the caret is read once the action is done. */
  fun after(
    editor: Editor,
    file: PsiFile,
    hook: EditorHook,
    start: Int? = null
  ) {
    val asked = providersWith(project, file, hook)
    val virtualFile = file.originalFile.virtualFile
    val isUnasked = asked.isEmpty() || virtualFile == null
    if (isUnasked) {
      return
    }
    ApplicationManager.getApplication().invokeLater({
      if (!editor.isDisposed) {
        val document = editor.document
        val text = document.immutableCharSequence.toString()
        val offset = editor.caretModel.offset
        val snapshot = DocumentSnapshot(virtualFile.path, languageIdOf(virtualFile), text, document.modificationStamp)
        val extras = extrasOf(hook, text, start, offset)
        sender.execute {
          asked.forEach { spec ->
            val request = snapshot.toRequest(spec.provider, offset, extras)
            NodeQuery.request(project, MessageType.EDITOR_ACTION, request).thenAccept { apply(editor, snapshot, it) }
          }
        }
      }
    }, project.disposed)
  }

  private fun extrasOf(
    hook: EditorHook,
    text: String,
    start: Int?,
    offset: Int
  ): Map<String, JsonValue> {
    val action = Field.ACTION to hook.wire.toJson()
    val pasted = start?.takeIf { it in 0..offset } ?: return mapOf(action)
    return mapOf(action, Field.START to pasted.toJson(), Field.PASTED to text.substring(pasted, offset).toJson())
  }

  private fun apply(
    editor: Editor,
    snapshot: DocumentSnapshot,
    answer: JsonValue
  ) {
    val modality = ModalityState.stateForComponent(editor.component)
    ApplicationManager.getApplication().invokeLater({
      if (!editor.isDisposed) {
        val document = editor.document
        val isCurrent = document.modificationStamp == snapshot.version
        val edits = TypedEdits.applicable(answer, snapshot.version, document.modificationStamp, document.textLength)
        val canApply = isCurrent && document.isWritable
        if (canApply) {
          WriteCommandAction.runWriteCommandAction(project, "Editor action", null, {
            edits.forEach { document.replaceString(it.start, it.end, it.text) }
          })
          answer.member(Field.CARET).intOrNull()?.takeIf { it in 0..document.textLength }?.let {
            editor.caretModel.moveToOffset(it)
          }
        }
      }
    }, modality, project.disposed)
  }
}
