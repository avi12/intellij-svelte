package com.avi12.intellijsvelte.surface

import com.avi12.intellijsvelte.gate.ProjectGateService
import com.avi12.intellijsvelte.process.HostService
import com.intellij.openapi.components.service
import com.intellij.openapi.project.DumbAware
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Disposer
import com.intellij.openapi.wm.ToolWindow
import com.intellij.openapi.wm.ToolWindowFactory
import com.intellij.ui.content.ContentFactory

/** A tool window the app fills: the surface is named after the tool window's id. */
class HostToolWindowFactory :
  ToolWindowFactory,
  DumbAware {
  override suspend fun isApplicableAsync(project: Project): Boolean = project.service<ProjectGateService>().isActive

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
