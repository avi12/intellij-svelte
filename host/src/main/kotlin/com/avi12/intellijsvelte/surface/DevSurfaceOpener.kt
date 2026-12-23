package com.avi12.intellijsvelte.surface

import com.avi12.intellijsvelte.dev.contributions.DevContributions
import com.avi12.intellijsvelte.dev.exchange.DevProperties
import com.avi12.intellijsvelte.dev.resources.DevResources
import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.themes.DevThemeApplier
import com.avi12.intellijsvelte.themes.ThemeHotSwap
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.startup.ProjectActivity
import com.intellij.openapi.wm.ToolWindowEP
import com.intellij.openapi.wm.ToolWindowManager
import com.intellij.openapi.wm.ex.ToolWindowManagerListener

/**
 * In a development run, shows the plugin's first tool window, named by the descriptor the IDE loaded (so an edit of it
 * applies as the plugin loads).
 */
class DevSurfaceOpener :
  ProjectActivity,
  HostExtension {
  override suspend fun execute(project: Project) {
    val isProductionRun = DevProperties.valueOf(DEV_PROPERTY) == null
    if (isProductionRun) {
      return
    }
    // The service watches the plugin's folder for the next build, which a plugin of themes alone would not start
    val session = project.service<HostService>()
    ThemeHotSwap.noteBeforeUnload(session)
    DevThemeApplier.start(session)
    // Queued, not awaited: a dialog the IDE shows at start (a licence, a trust prompt) would hold this activity
    ApplicationManager.getApplication().invokeLater(ThemeHotSwap::restore)
    // The tool windows are among the contributions the host registers itself, and the IDE adds them asynchronously
    DevResources.watchToolWindows(project)
    val contributions = service<DevContributions>()
    contributions.projectOpened(project)
    contributions.start { showFirstToolWindow(project) }
  }

  private fun showFirstToolWindow(project: Project) {
    val toolWindowId =
      ToolWindowEP.EP_NAME.extensionList
        .firstOrNull { it.pluginDescriptor.pluginClassLoader === DevSurfaceOpener::class.java.classLoader }
        ?.id
        ?: return
    val manager = ToolWindowManager.getInstance(project)
    val registered = manager.getToolWindow(toolWindowId)
    val isRegistered = registered != null
    if (isRegistered) {
      manager.invokeLater { registered.show() }
      return
    }
    val connection = project.messageBus.connect(project)
    connection.subscribe(
      ToolWindowManagerListener.TOPIC,
      object : ToolWindowManagerListener {
        override fun toolWindowsRegistered(
          ids: List<String>,
          toolWindowManager: ToolWindowManager
        ) {
          if (toolWindowId !in ids) {
            return
          }
          connection.disconnect()
          toolWindowManager.invokeLater { toolWindowManager.getToolWindow(toolWindowId)?.show() }
        }
      }
    )
  }

  private companion object {
    const val DEV_PROPERTY = "intellij.svelte.open"
  }
}
