package com.avi12.intellijsvelte.banners

import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.documents.ProviderKey
import com.avi12.intellijsvelte.language.providers.ProviderAnswers
import com.intellij.openapi.Disposable
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.Document
import com.intellij.openapi.editor.EditorFactory
import com.intellij.openapi.editor.event.DocumentEvent
import com.intellij.openapi.editor.event.DocumentListener
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.fileEditor.FileEditorManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.ui.EditorNotifications
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicBoolean

/** A banner and the provider and file it is of. */
internal data class ShownBanner(
  val key: ProviderKey,
  val banner: Banner
)

/**
 * Keeps the banners of the open files current, without the editor ever waiting for the app: until an answer for a new
 * version arrives the banner already there stays, and the editor is told to draw again when it does. The platform
 * asks as a file opens only, so a change of the document asks again after a quiet moment.
 */
@Service(Service.Level.PROJECT)
internal class BannerController(
  private val project: Project,
  private val scope: CoroutineScope
) : Disposable {
  private val answers =
    ProviderAnswers(project, LanguageKind.BANNER, REMEMBERED) { answer, _ ->
      Banner.parseAll(answer)
    }
  private val shown = ConcurrentHashMap<ProviderKey, Banner>()
  private val dismissed = ConcurrentHashMap.newKeySet<Pair<ProviderKey, String>>()
  private val updates = ConcurrentHashMap<VirtualFile, Job>()
  private val isListening = AtomicBoolean()

  /** The banners to draw over a file now. Needs read access. */
  fun bannersOf(
    file: VirtualFile,
    document: Document
  ): List<ShownBanner> {
    listen()
    val asked = answers.request(file, document) { answer -> answer.whenComplete { _, _ -> update(file) } }
    return asked.mapNotNull { question ->
      val key = ProviderKey(file.path, question.provider)
      val isPending = question.arrived == null
      val banner =
        if (isPending) {
          shown[key]
        } else {
          remember(key, question.arrived?.firstOrNull())
        }
      banner?.takeUnless { key to it.message in dismissed }?.let { ShownBanner(key, it) }
    }
  }

  fun dismiss(
    file: VirtualFile,
    shown: ShownBanner
  ) {
    dismissed.add(shown.key to shown.banner.message)
    update(file)
  }

  override fun dispose() = Unit

  /** Keeps what a provider answered last, which stays on screen while the next answer is on its way. */
  private fun remember(
    key: ProviderKey,
    banner: Banner?
  ): Banner? {
    banner?.let { shown[key] = it } ?: shown.remove(key)
    return banner
  }

  private fun update(file: VirtualFile) {
    EditorNotifications.getInstance(project).updateNotifications(file)
  }

  private fun listen() {
    if (!isListening.compareAndSet(false, true)) {
      return
    }
    EditorFactory.getInstance().eventMulticaster.addDocumentListener(
      object : DocumentListener {
        override fun documentChanged(event: DocumentEvent) = updateSoon(event.document)
      },
      this
    )
  }

  private fun updateSoon(document: Document) {
    val file = FileDocumentManager.getInstance().getFile(document) ?: return
    val isShowing =
      LanguageKind.BANNER.covering(project, file.path).isNotEmpty() &&
        project.service<FileEditorManager>().isFileOpen(file)
    if (!isShowing) {
      return
    }
    val update =
      scope.launch {
        delay(QUIET_MS)
        update(file)
      }
    updates.put(file, update)?.cancel(null)
    update.invokeOnCompletion { updates.remove(file, update) }
  }

  private companion object {
    const val REMEMBERED = 256
    const val QUIET_MS = 300L
  }
}
