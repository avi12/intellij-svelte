package com.avi12.intellijsvelte.dev

import com.avi12.intellijsvelte.dev.lookup.refreshOpenLookups
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.projects.openProjects
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.ModalityState
import java.awt.Window
import java.nio.file.Files
import java.nio.file.Path
import java.nio.file.attribute.FileTime

/** What the hot-swap agent writes each time it has answered a swap. */
private const val RESULT_FILE = "result.txt"

/**
 * Lays out and paints what is open again once classes were swapped in: Swing keeps the sizes the old code gave until
 * something asks anew, so an open dialog or tool window would look as before until it was opened again. The daemon
 * also runs again, as it keeps what the old code of a line marker provider, annotator or inlay provider gave until the
 * file changes.
 */
internal object SwapRedraw {
  private var answered: FileTime? = null

  fun check(exchange: Path) {
    val result = exchange.resolve(RESULT_FILE)
    if (!Files.isRegularFile(result)) {
      return
    }
    val written = Files.getLastModifiedTime(result)
    val isSeen = written == answered
    if (isSeen) {
      return
    }
    answered = written
    // Any modality, as Settings is a modal dialog; this only lays out and paints
    ApplicationManager.getApplication().invokeLater(
      {
        openHosts().forEach { it.codeSwapped() }
        renewWidgets()
        redrawViews(Window.getWindows().asList()) { it.javaClass.classLoader === pluginLoader }
      },
      ModalityState.any()
    )
    rerunDaemons()
    refreshOpenLookups()
  }

  // A tool window that is hidden is out of every window, so its widgets are reached through the projects' hosts
  private fun renewWidgets() = openHosts().forEach { it.ui.renew() }

  private fun openHosts(): List<HostService> =
    openProjects().mapNotNull { project -> project.getServiceIfCreated(HostService::class.java) }
}
