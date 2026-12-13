package com.avi12.intellijsvelte.documents

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.Disposable
import com.intellij.openapi.editor.Document
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.editor.EditorFactory
import com.intellij.openapi.editor.EditorKind
import com.intellij.openapi.editor.event.DocumentEvent
import com.intellij.openapi.editor.event.DocumentListener
import com.intellij.openapi.editor.event.EditorFactoryEvent
import com.intellij.openapi.editor.event.EditorFactoryListener
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.util.Disposer

/** Tells the app of changed documents and closed editors, while the app asked to be told. */
internal class DocumentWatcher(
  private val context: IdeContext
) {
  private var watching: Disposable? = null

  @Synchronized
  fun watch(isWatching: Boolean) {
    val isSame = isWatching == (watching != null)
    if (isSame) {
      return
    }
    watching?.let(Disposer::dispose)
    watching = null
    if (!isWatching) {
      return
    }
    watching = start()
  }

  private fun start(): Disposable {
    val lifetime = Disposer.newDisposable(context.parent, "intellij-svelte document watcher")
    val factory = EditorFactory.getInstance()
    factory.eventMulticaster.addDocumentListener(
      object : DocumentListener {
        override fun documentChanged(event: DocumentEvent) = reportChange(event.document)
      },
      lifetime
    )
    factory.addEditorFactoryListener(
      object : EditorFactoryListener {
        override fun editorReleased(event: EditorFactoryEvent) = reportClosed(event)
      },
      lifetime
    )
    return lifetime
  }

  private fun reportChange(document: Document) {
    val path = localPathOf(document) ?: return
    context.send(
      MessageType.DOCUMENT_CHANGED,
      jsonObject(Field.PATH to path.toJson(), Field.VERSION to versionOf(document))
    )
  }

  private fun reportClosed(event: EditorFactoryEvent) {
    val editor = event.editor
    val isProjectEditor = editor.project == context.project && editor.editorKind == EditorKind.MAIN_EDITOR
    if (!isProjectEditor) {
      return
    }
    // The app hears of a document's last editor closing: a split of the same file may still be open
    val isStillOpen = hasOtherEditor(editor)
    if (isStillOpen) {
      return
    }
    val path = localPathOf(editor.document) ?: return
    context.send(MessageType.EDITOR_CLOSED, jsonObject(Field.PATH to path.toJson()))
  }

  private fun hasOtherEditor(released: Editor) =
    EditorFactory
      .getInstance()
      .getEditors(released.document, context.project)
      .any { it !== released && it.editorKind == EditorKind.MAIN_EDITOR }

  private fun localPathOf(document: Document): String? {
    val file = FileDocumentManager.getInstance().getFile(document) ?: return null
    return file.path.takeIf { file.isInLocalFileSystem }
  }
}
