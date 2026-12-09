package com.avi12.intellijsvelte.projecttree

import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.VersionCache
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.documents.ProviderKey
import com.avi12.intellijsvelte.language.documents.Stamp
import com.avi12.intellijsvelte.language.providers.ProviderChanges
import com.avi12.intellijsvelte.process.onUiThread
import com.intellij.ide.projectView.ProjectView
import com.intellij.openapi.Disposable
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.openapi.vfs.VirtualFileManager
import com.intellij.openapi.vfs.newvfs.BulkFileListener
import com.intellij.openapi.vfs.newvfs.events.VFileContentChangeEvent
import com.intellij.openapi.vfs.newvfs.events.VFileEvent
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicBoolean

/**
 * What the app's decorators say about the files of the project view, which never waits for them: a node is drawn
 * with what is known, and the tree is refreshed when an answer changes it. A file is asked about again once its
 * content, the app or the decorators change.
 */
@Service(Service.Level.PROJECT)
internal class TreeDecorations(
  private val project: Project,
  private val scope: CoroutineScope
) : Disposable {
  private val answers = VersionCache<ProviderKey, Pair<Stamp, Int>, TreeDecoration>(REMEMBERED)

  /** How often the files in each folder changed, so what is under it is asked for again. */
  private val folderChanges = ConcurrentHashMap<String, Int>()
  private val shown = ConcurrentHashMap<ProviderKey, TreeDecoration>()
  private val isRefreshQueued = AtomicBoolean()
  private val batches =
    Batcher<TreeNodeFacts, TreeDecoration>(BATCH, ::later) { provider, nodes ->
      NodeQuery
        .request(project, LanguageKind.TREE.messageType, TreeDecoration.request(provider, nodes))
        .thenApply(TreeDecoration::parseAll)
    }

  init {
    // Also after the app refreshed its providers or started again
    project.service<ProviderChanges>().listen(this, ::refresh)
    project.messageBus.connect(this).subscribe(
      VirtualFileManager.VFS_CHANGES,
      object : BulkFileListener {
        override fun after(events: List<VFileEvent>) = filesChanged(events)
      }
    )
  }

  /** What is known of the node now. Needs read access. */
  fun of(file: VirtualFile): TreeDecoration {
    val specs = LanguageKind.TREE.covering(project, file.name)
    if (specs.isEmpty()) {
      return TreeDecoration.NONE
    }
    val stamp = Stamp.of(project, LanguageKind.TREE, file.modificationStamp) to (folderChanges[file.path] ?: 0)
    return specs.fold(TreeDecoration.NONE) { merged, spec ->
      val key = ProviderKey(file.path, spec.provider)
      answers.get(key, stamp) {
        batches
          .ask(spec.provider, TreeNodeFacts(file.path, file.name, file.isDirectory))
          .also { answer -> answer.thenAccept { remember(key, it) } }
      }
      merged + (shown[key] ?: TreeDecoration.NONE)
    }
  }

  override fun dispose() = Unit

  private fun remember(
    key: ProviderKey,
    decoration: TreeDecoration
  ) {
    val previous = shown.put(key, decoration) ?: TreeDecoration.NONE
    val isChanged = previous != decoration
    if (isChanged) {
      refreshSoon()
    }
  }

  private fun filesChanged(events: List<VFileEvent>) {
    val folders = changedFolders(events).filter { isCovered(it.substringAfterLast('/')) }
    folders.forEach { folderChanges.merge(it, 1, Int::plus) }
    val isContentCovered = events.any { it is VFileContentChangeEvent && isCovered(it.file.name) }
    val isStale = isContentCovered || folders.isNotEmpty()
    if (isStale) {
      refreshSoon()
    }
  }

  private fun isCovered(name: String): Boolean = LanguageKind.TREE.covering(project, name).isNotEmpty()

  private fun later(action: () -> Unit) {
    scope.launch {
      delay(GATHER_MS)
      action()
    }
  }

  private fun refreshSoon() {
    if (!isRefreshQueued.compareAndSet(false, true)) {
      return
    }
    later {
      isRefreshQueued.set(false)
      onUiThread(project, ::refresh)
    }
  }

  private fun refresh() {
    ProjectView.getInstance(project).refresh()
  }

  private companion object {
    const val REMEMBERED = 20_000
    const val BATCH = 200
    const val GATHER_MS = 30L
  }
}
