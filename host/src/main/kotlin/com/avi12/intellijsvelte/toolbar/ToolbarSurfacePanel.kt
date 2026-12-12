package com.avi12.intellijsvelte.toolbar

import com.avi12.intellijsvelte.gate.ProjectGateService
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.surface.SurfaceView
import com.intellij.ide.impl.ProjectUtil
import com.intellij.openapi.components.service
import java.awt.BorderLayout
import javax.swing.JPanel

/**
 * The place of one toolbar widget: the surface is open while the toolbar shows it, in the project of the window it is
 * in, and closed as the toolbar drops it (when the window closes or the toolbar is rebuilt).
 */
internal class ToolbarSurfacePanel(
  private val surface: String,
  accessibleName: String?
) : JPanel(BorderLayout()) {
  private var shown: Shown? = null

  private class Shown(
    val host: HostService,
    val view: SurfaceView
  )

  init {
    isOpaque = false
    accessibleContext.accessibleName = accessibleName
  }

  override fun addNotify() {
    super.addNotify()
    val project = ProjectUtil.getProjectForComponent(this) ?: return
    val isActive = !project.isDisposed && project.service<ProjectGateService>().isActive
    val isShowable = isActive && surface.isNotEmpty()
    if (!isShowable) {
      return
    }
    val host = project.service<HostService>()
    val view = host.surfaces.open(surface)
    shown = Shown(host, view)
    add(view.component, BorderLayout.CENTER)
    host.ensureStarted()
  }

  override fun removeNotify() {
    shown?.let { it.host.surfaces.closeView(surface, it.view) }
    shown = null
    removeAll()
    super.removeNotify()
  }
}
