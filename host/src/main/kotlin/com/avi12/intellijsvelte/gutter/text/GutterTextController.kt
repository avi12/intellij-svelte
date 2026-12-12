package com.avi12.intellijsvelte.gutter.text

import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.providers.ProviderAnswers
import com.avi12.intellijsvelte.language.providers.ProviderChanges
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.EDT
import com.intellij.openapi.application.ModalityState
import com.intellij.openapi.application.asContextElement
import com.intellij.openapi.application.readAction
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.Document
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.editor.EditorFactory
import com.intellij.openapi.editor.event.DocumentEvent
import com.intellij.openapi.editor.event.DocumentListener
import com.intellij.openapi.editor.event.EditorFactoryEvent
import com.intellij.openapi.editor.event.EditorFactoryListener
import com.intellij.openapi.editor.ex.EditorGutterComponentEx
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Key
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.future.await
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicBoolean

/** The providers whose column the user closed in an editor; they stay closed until the editor opens again. */
private val CLOSED = Key.create<MutableSet<String>>("intellij-svelte.gutterText.closed")

/**
 * Keeps the gutter text columns of the project's editors current, one per provider that covers the file, without the
 * editor ever waiting for the app. An editor that opens, a document that changes or a provider that may answer
 * differently is asked about a moment later in the background; an answer is drawn only if the document still has
 * the version it was asked for, so a late answer for older text is dropped.
 */
@Service(Service.Level.PROJECT)
internal class GutterTextController(
  private val project: Project,
  private val scope: CoroutineScope
) : Disposable {
  private val isStarted = AtomicBoolean()
  private val answers =
    ProviderAnswers(project, LanguageKind.GUTTER_TEXT, REMEMBERED) { answer, _ -> GutterTextLine.parseAll(answer) }
  private val refreshes = ConcurrentHashMap<Document, Job>()

  fun start() {
    if (!isStarted.compareAndSet(false, true)) {
      return
    }
    val factory = EditorFactory.getInstance()
    factory.addEditorFactoryListener(
      object : EditorFactoryListener {
        override fun editorCreated(event: EditorFactoryEvent) = refreshSoon(event.editor.document)
      },
      this
    )
    factory.eventMulticaster.addDocumentListener(
      object : DocumentListener {
        override fun documentChanged(event: DocumentEvent) = refreshSoon(event.document)
      },
      this
    )
    project.service<ProviderChanges>().listen(this, ::refreshAll)
    refreshAll()
  }

  /** Closes the columns this plugin drew, so no editor keeps its code once the plugin goes. */
  override fun dispose() {
    val closeAll = { EditorFactory.getInstance().allEditors.forEach { close(it, own(it)) } }
    val application = ApplicationManager.getApplication()
    if (application.isDispatchThread) {
      closeAll()
      return
    }
    application.invokeLater(closeAll, ModalityState.any())
  }

  private fun refreshAll() {
    EditorFactory.getInstance().allEditors.forEach { refreshSoon(it.document) }
  }

  private fun editorsOf(document: Document): List<Editor> =
    EditorFactory.getInstance().editors(document, project).toList()

  private fun own(editor: Editor): List<HostGutterText> =
    editor.gutter.textAnnotations.filterIsInstance<HostGutterText>()

  private fun refreshSoon(document: Document) {
    val hasEditor = editorsOf(document).isNotEmpty()
    if (!hasEditor) {
      return
    }
    val refresh =
      scope.launch {
        delay(QUIET_MS)
        refresh(document)
      }
    refreshes.put(document, refresh)?.cancel(null)
    refresh.invokeOnCompletion { refreshes.remove(document, refresh) }
  }

  private suspend fun refresh(document: Document) {
    val file = FileDocumentManager.getInstance().getFile(document) ?: return
    val (version, asked) = readAction { document.modificationStamp to answers.request(file, document) }
    val columns =
      asked.map { question ->
        val lines = withTimeoutOrNull(TIMEOUT_MS) { runCatching { question.answer.await() }.getOrNull() }
        question.provider to lines.orEmpty()
      }
    withContext(Dispatchers.EDT + ModalityState.any().asContextElement()) {
      val isCurrent = document.modificationStamp == version
      if (isCurrent) {
        editorsOf(document).forEach { show(it, file.path, columns) }
      }
    }
  }

  private fun show(
    editor: Editor,
    path: String,
    columns: List<Pair<String, List<GutterTextLine>>>
  ) {
    if (editor.isDisposed) {
      return
    }
    val drawn = own(editor).associateBy { it.provider }
    val shown = columns.filter { (_, lines) -> lines.isNotEmpty() }.toMap()
    close(editor, drawn.values.filter { it.provider !in shown })
    val closedByUser = editor.getUserData(CLOSED).orEmpty()
    for ((provider, lines) in shown) {
      val isClosedByUser = provider in closedByUser
      if (isClosedByUser) {
        continue
      }
      val column = drawn[provider] ?: register(editor, path, provider)
      column.update(lines.filter { it.line < editor.document.lineCount })
    }
    (editor.gutter as? EditorGutterComponentEx)?.revalidateMarkup()
  }

  private fun register(
    editor: Editor,
    path: String,
    provider: String
  ): HostGutterText {
    val column =
      HostGutterText(project, editor, provider, path) {
        val closed =
          editor.getUserData(CLOSED) ?: ConcurrentHashMap.newKeySet<String>().also { editor.putUserData(CLOSED, it) }
        closed += provider
      }
    editor.gutter.registerTextAnnotation(column, column)
    return column
  }

  private fun close(
    editor: Editor,
    columns: List<HostGutterText>
  ) {
    val isNothingToClose = columns.isEmpty() || editor.isDisposed
    if (isNothingToClose) {
      return
    }
    columns.forEach { it.isClosingItself = true }
    editor.gutter.closeTextAnnotations(columns)
  }

  private companion object {
    const val REMEMBERED = 64
    const val QUIET_MS = 150L
    const val TIMEOUT_MS = 5000L
  }
}
