package com.avi12.intellijsvelte.workspace

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.util.Disposer
import com.intellij.openapi.vfs.VirtualFileManager
import com.intellij.openapi.vfs.newvfs.BulkFileListener
import com.intellij.openapi.vfs.newvfs.events.VFileEvent
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** The paths that changed since they were last taken, each once, in the order they first changed. */
internal class PathBatch {
  private val paths = LinkedHashSet<String>()

  @Synchronized
  fun add(changed: Collection<String>) {
    paths += changed
  }

  @Synchronized
  fun drain(): List<String> {
    val drained = paths.toList()
    paths.clear()
    return drained
  }
}

/** Whether a path is the folder or inside it; paths use forward slashes, as the IDE's do. */
internal fun isInside(
  path: String,
  folder: String
): Boolean = path == folder || path.startsWith(folder.trimEnd('/') + "/")

/**
 * Tells the app which files of the project changed, while the app asked to be told. The IDE reports changes on
 * the UI thread; they are only gathered there, and sent from a coroutine a moment later, many changes as one message.
 */
internal class FileWatcher(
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
    watching =
      if (isWatching) {
        start()
      } else {
        null
      }
  }

  private fun start(): Disposable {
    val lifetime = Disposer.newDisposable(context.parent, "intellij-svelte file watcher")
    val batch = PathBatch()
    val signal = Channel<Unit>(Channel.CONFLATED)
    val sending =
      context.scope.launch {
        for (ignored in signal) {
          delay(BATCH_MILLISECONDS)
          report(batch.drain())
        }
      }
    Disposer.register(lifetime) { sending.cancel() }
    val folder = context.project.basePath
    ApplicationManager.getApplication().messageBus.connect(lifetime).subscribe(
      VirtualFileManager.VFS_CHANGES,
      object : BulkFileListener {
        override fun after(events: List<VFileEvent>) {
          val changed = events.map { it.path }.filter { folder == null || isInside(it, folder) }
          if (changed.isNotEmpty()) {
            batch.add(changed)
            signal.trySend(Unit)
          }
        }
      }
    )
    return lifetime
  }

  private fun report(paths: List<String>) {
    if (paths.isNotEmpty()) {
      context.send(MessageType.FILES_CHANGED, jsonObject(Field.PATHS to JsonArray(paths.map { it.toJson() })))
    }
  }

  private companion object {
    const val BATCH_MILLISECONDS = 150L
  }
}
