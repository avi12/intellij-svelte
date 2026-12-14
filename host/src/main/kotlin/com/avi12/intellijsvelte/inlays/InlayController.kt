package com.avi12.intellijsvelte.inlays

import com.avi12.intellijsvelte.inlays.hints.HostHintsProvider
import com.avi12.intellijsvelte.inlays.hints.TextHints
import com.avi12.intellijsvelte.inlays.hints.isTextHint
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.VersionCache
import com.avi12.intellijsvelte.language.documents.DocumentSnapshot
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.documents.ProviderKey
import com.avi12.intellijsvelte.language.documents.Stamp
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.EDT
import com.intellij.openapi.application.ModalityState
import com.intellij.openapi.application.asContextElement
import com.intellij.openapi.application.readAction
import com.intellij.openapi.components.Service
import com.intellij.openapi.editor.Document
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.editor.EditorCustomElementRenderer
import com.intellij.openapi.editor.EditorFactory
import com.intellij.openapi.editor.InlayModel
import com.intellij.openapi.editor.event.DocumentEvent
import com.intellij.openapi.editor.event.DocumentListener
import com.intellij.openapi.editor.event.EditorFactoryEvent
import com.intellij.openapi.editor.event.EditorFactoryListener
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Disposer
import com.intellij.openapi.vfs.VirtualFile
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

/**
 * Keeps the app's pictures in the project's editors current, without the editor ever waiting for the app. An
 * editor that opens, or a document that changes, is asked about a moment later in the background; the answer is
 * kept per document version, and it is drawn only if the document still has that version when it arrives, so a
 * late answer for older text is dropped. Until then the pictures already there move with the text around them.
 *
 * The pictures are inline elements of the editor's own inlay model, which the declarative hints of the IDE cannot
 * draw; the text hints go to [TextHints], which the IDE's declarative hints pass draws ([HostHintsProvider]).
 */
@Service(Service.Level.PROJECT)
internal class InlayController(
  private val project: Project,
  private val scope: CoroutineScope
) : Disposable {
  private val isStarted = AtomicBoolean()
  private val cache = VersionCache<ProviderKey, Stamp, List<InlayItem>>(REMEMBERED)
  private val previewCache = VersionCache<ProviderKey, Stamp, PreviewDrawing>(REMEMBERED)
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
    val events = factory.eventMulticaster
    events.addDocumentListener(
      object : DocumentListener {
        override fun documentChanged(event: DocumentEvent) = refreshSoon(event.document)
      },
      this
    )
    val pointer = InlayPointer(project)
    events.addEditorMouseListener(pointer, this)
    events.addEditorMouseMotionListener(pointer, this)
    factory.allEditors.forEach { refreshSoon(it.document) }
  }

  override fun dispose() = Unit

  /** Asks again for every open editor, whatever the cache holds: the answers are stale once their kind is refreshed. */
  fun refreshAll() {
    EditorFactory.getInstance().allEditors.forEach { refreshSoon(it.document) }
  }

  private fun editorsOf(document: Document): List<Editor> =
    EditorFactory.getInstance().editors(document, project).toList()

  private fun refreshSoon(document: Document) {
    val file = FileDocumentManager.getInstance().getFile(document) ?: return
    val specs = LanguageKind.INLAYS.covering(project, file.path)
    val previewSpecs = LanguageKind.PREVIEWS.covering(project, file.path)
    val isIdle = (specs.isEmpty() && previewSpecs.isEmpty()) || editorsOf(document).isEmpty()
    if (isIdle) {
      return
    }
    val refresh =
      scope.launch {
        delay(QUIET_MS)
        refresh(file, document, specs, previewSpecs)
      }
    refreshes.put(document, refresh)?.cancel(null)
    refresh.invokeOnCompletion { refreshes.remove(document, refresh) }
  }

  private suspend fun refresh(
    file: VirtualFile,
    document: Document,
    specs: List<ProviderSpec>,
    previewSpecs: List<ProviderSpec>
  ) {
    val snapshot = readAction { DocumentSnapshot.of(file, document) }
    val stamp = Stamp.of(project, LanguageKind.INLAYS, snapshot.version)
    val asked =
      specs.map { spec ->
        cache.get(ProviderKey(snapshot.path, spec.provider), stamp) {
          NodeQuery
            .ask(project, LanguageKind.INLAYS, spec, snapshot)
            .thenApply { InlayItem.parseAll(it, snapshot.text.length) }
        }
      }
    val items =
      asked.flatMap { answer ->
        withTimeoutOrNull(TIMEOUT_MS) { runCatching { answer.await() }.getOrNull() }.orEmpty()
      }
    val previews = askPreviews(snapshot, previewSpecs)
    val (hints, pictures) = items.partition(::isTextHint)
    withContext(Dispatchers.EDT + ModalityState.any().asContextElement()) {
      val isCurrent = document.modificationStamp == snapshot.version
      if (isCurrent) {
        val editors = editorsOf(document)
        editors.forEach {
          show(it, pictures + previews.inlays)
          PreviewHighlighters.show(it, previews.ranges)
        }
        TextHints.show(project, document, hints, editors)
      }
    }
  }

  private suspend fun askPreviews(
    snapshot: DocumentSnapshot,
    specs: List<ProviderSpec>
  ): PreviewDrawing {
    val stamp = Stamp.of(project, LanguageKind.PREVIEWS, snapshot.version)
    val asked =
      specs.map { spec ->
        previewCache.get(ProviderKey(snapshot.path, spec.provider), stamp) {
          NodeQuery
            .ask(project, LanguageKind.PREVIEWS, spec, snapshot)
            .thenApply { PreviewDrawing.parse(it, snapshot.text.length) }
        }
      }
    val drawings =
      asked.map { answer ->
        withTimeoutOrNull(TIMEOUT_MS) { runCatching { answer.await() }.getOrNull() } ?: PreviewDrawing.EMPTY
      }
    return PreviewDrawing(drawings.flatMap { it.inlays }, drawings.flatMap { it.ranges })
  }

  private fun show(
    editor: Editor,
    items: List<InlayItem>
  ) {
    if (editor.isDisposed) {
      return
    }
    val model = editor.inlayModel
    val length = editor.document.textLength
    model.execute(true) {
      val drawn =
        (
          model.getInlineElementsInRange(0, length) +
            model.getAfterLineEndElementsInRange(0, length) +
            model.getBlockElementsInRange(0, length)
        ).filter { AppInlays.isOwn(it.renderer) }
      drawn.forEach(Disposer::dispose)
      items.forEach { add(model, it) }
    }
  }

  private fun add(
    model: InlayModel,
    item: InlayItem
  ) {
    val image = item.image
    val color = item.color
    // Typed as the platform's interface: the common supertype would be `AppInlayRenderer`, whose cast a swapped
    // class that still implements an older version of it fails, after the old inlays were removed
    val renderer: EditorCustomElementRenderer =
      when {
        image != null -> ImageInlayRenderer(item, image)
        color != null -> ColorInlayRenderer(item, color)
        else -> TextInlayRenderer(item, item.text ?: return)
      }
    when (item.placement) {
      InlayPlacement.INLINE -> model.addInlineElement(item.offset, false, renderer)
      InlayPlacement.LINE_END -> model.addAfterLineEndElement(item.offset, false, renderer)
      InlayPlacement.ABOVE -> model.addBlockElement(item.offset, false, true, 0, renderer)
    }
  }

  private companion object {
    const val REMEMBERED = 64
    const val QUIET_MS = 150L
    const val TIMEOUT_MS = 5000L
  }
}
