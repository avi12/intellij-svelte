package com.avi12.intellijsvelte.customeditor

import com.avi12.intellijsvelte.process.HostService
import com.intellij.openapi.Disposable
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Disposer
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.openapi.vfs.VirtualFileManager
import java.util.concurrent.atomic.AtomicInteger
import javax.swing.JComponent

private val tabNumbers by lazy { AtomicInteger() }

/**
 * The surface of one tab, apart from the editor that shows it: told which file it shows before it opens and when the
 * file moves, and open until [close], however often its editor is built.
 */
internal class TabSurface(
  project: Project,
  override val file: VirtualFile,
  override val name: String,
  parent: Disposable
) : LedgerTab {
  private val host = project.service<HostService>()
  private val surface = CustomEditorSpec.surfaceOf(name, tabNumbers.incrementAndGet())
  private val watch = Disposer.newDisposable(parent, "intellij-svelte editor tab")
  val view: JComponent

  init {
    val reporter = TabFileReporter(host, surface, file)
    reporter.tell()
    view = host.surfaces.open(surface).component
    project.messageBus.connect(watch).subscribe(VirtualFileManager.VFS_CHANGES, reporter)
    host.ensureStarted()
  }

  fun close() {
    Disposer.dispose(watch)
    host.surfaces.close(surface)
    host.surfaces.mount(surface, null)
  }
}
