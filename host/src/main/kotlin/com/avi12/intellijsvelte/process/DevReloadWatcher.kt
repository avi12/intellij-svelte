package com.avi12.intellijsvelte.process

import com.intellij.openapi.Disposable
import com.intellij.openapi.util.Disposer
import com.intellij.openapi.vfs.LocalFileSystem
import com.intellij.openapi.vfs.VfsUtil
import com.intellij.util.concurrency.AppExecutorUtil
import java.nio.file.Files
import java.nio.file.Path
import java.util.concurrent.TimeUnit
import kotlin.io.path.getLastModifiedTime
import kotlin.io.path.isDirectory
import kotlin.io.path.listDirectoryEntries

/**
 * In a sandbox IDE that reloads plugins by itself, tells the IDE the moment a rebuilt jar of the plugin lands: the IDE
 * looks only when its window gets focus, and a development run rebuilds while another window has it. Only a jar whose
 * time on disk changed is refreshed: the IDE reloads on any change event in the plugin's folder, and a forced refresh
 * of the whole folder made it report unchanged files as changed and reload the plugin again and again.
 */
internal object DevReloadWatcher {
  private const val AUTO_RELOAD_PROPERTY = "idea.auto.reload.plugins"
  private const val INTERVAL_MILLISECONDS = 1000L

  fun startIfAutoReloading(
    parent: Disposable,
    folder: Path?
  ) {
    val isManualReload = folder == null || !java.lang.Boolean.getBoolean(AUTO_RELOAD_PROPERTY)
    if (isManualReload) {
      return
    }
    val library = folder.resolve("lib")
    var seen = jarTimes(library)
    val watching =
      AppExecutorUtil.getAppScheduledExecutorService().scheduleWithFixedDelay(
        {
          val now = jarTimes(library)
          val changed = now.filter { (jar, time) -> seen[jar] != time }.keys
          seen = now
          refresh(changed)
        },
        INTERVAL_MILLISECONDS,
        INTERVAL_MILLISECONDS,
        TimeUnit.MILLISECONDS
      )
    Disposer.register(parent) { watching.cancel(false) }
  }

  private fun jarTimes(library: Path): Map<Path, Long> {
    if (!library.isDirectory()) {
      return emptyMap()
    }
    return library
      .listDirectoryEntries("*.jar")
      .filter { Files.isRegularFile(it) }
      .associateWith { runCatching { it.getLastModifiedTime().toMillis() }.getOrDefault(0L) }
  }

  private fun refresh(jars: Set<Path>) {
    for (jar in jars) {
      val file = LocalFileSystem.getInstance().refreshAndFindFileByNioFile(jar) ?: continue
      VfsUtil.markDirtyAndRefresh(true, false, false, file)
    }
  }
}
