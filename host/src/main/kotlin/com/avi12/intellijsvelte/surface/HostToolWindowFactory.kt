package com.avi12.intellijsvelte.surface

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.gate.ProjectGateService
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.split.SplitSide
import com.avi12.intellijsvelte.split.splitSide
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Disposer
import com.intellij.openapi.wm.ToolWindow
import com.intellij.openapi.wm.ToolWindowFactory
import com.intellij.ui.content.ContentFactory

/** A tool window the app fills: the surface is named after the tool window's id. */
class HostToolWindowFactory :
  ToolWindowFactory,
  HostExtension {
  // The backend of a split plugin has no screen: the frontend shows the tool window
  override suspend fun isApplicableAsync(project: Project): Boolean {
    val gate = project.service<ProjectGateService>()
    return splitSide() != SplitSide.BACKEND && (gate.isActive || gate.isAwaitingTrust)
  }

  // A window that waits for trust is registered but unavailable, so it appears the moment the user trusts the project
  override fun init(toolWindow: ToolWindow) {
    val gate = toolWindow.project.service<ProjectGateService>()
    val isWaiting = !gate.isActive && gate.isAwaitingTrust
    if (!isWaiting) {
      return
    }
    toolWindow.isAvailable = false
    gate.onceAllowedToRun {
      ApplicationManager.getApplication().invokeLater {
        toolWindow.isAvailable = !toolWindow.isDisposed && gate.isActive
      }
    }
  }

  override fun createToolWindowContent(
    project: Project,
    toolWindow: ToolWindow
  ) {
    val host = project.service<HostService>()
    val surface = toolWindow.id
    val view = host.surfaces.open(surface)
    val content = ContentFactory.getInstance().createContent(view.component, null, false)
    Disposer.register(content) { host.surfaces.close(surface) }
    toolWindow.contentManager.addContent(content)
    host.ensureStarted()
  }
}
