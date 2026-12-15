package com.avi12.intellijsvelte.settings

import com.avi12.intellijsvelte.process.HostService
import com.intellij.openapi.components.service
import com.intellij.openapi.options.Configurable
import com.intellij.openapi.project.Project
import com.intellij.openapi.project.ProjectManager
import com.intellij.openapi.wm.IdeFocusManager
import com.intellij.ui.components.JBLabel
import com.intellij.ui.components.JBScrollPane
import com.intellij.util.ui.JBUI
import javax.swing.JComponent
import javax.swing.JViewport
import javax.swing.SwingConstants

/**
 * A page of the Settings dialog the app fills. `plugin.xml` cannot tell one shared class which page it is, so the
 * build writes a subclass per page that only names its surface; its title is the descriptor's `displayName`, so an
 * edit of the title needs no new class. Everything a page does is here.
 *
 * The surface opens when the dialog shows the page and closes with the dialog, so the app mounts and unmounts its
 * component as it does for a tool window. The component saves each change as it is made, so there is never
 * anything to apply, unless the page asks for [hasApplyButton]: it then says through `settingsModified` that it holds
 * changes and saves them when Apply or OK reaches it as `settingsApply`.
 *
 * @param project The project of a project-level page, or null for a page of the IDE, which is shown by the app of
 *   the project whose window has the focus.
 */
open class HostConfigurable(
  private val surface: String,
  private val project: Project?,
  private val hasApplyButton: Boolean = false
) : Configurable,
  Configurable.NoScroll {
  private var shownBy: HostService? = null

  override fun getDisplayName(): String {
    val pages =
      Configurable.APPLICATION_CONFIGURABLE.extensionList +
        project?.let { Configurable.PROJECT_CONFIGURABLE.getExtensions(it).toList() }.orEmpty()
    return pages.firstOrNull { it.instanceClass == javaClass.name }?.displayName ?: surface
  }

  override fun createComponent(): JComponent {
    val owner = project ?: focusedProject() ?: return JBLabel(NO_PROJECT_TEXT, SwingConstants.CENTER)
    val host = owner.service<HostService>()
    val view = host.surfaces.open(surface)
    host.ensureStarted()
    shownBy = host
    // A scroll pane of the page's own: the dialog's does not follow a page whose height changes after it is shown
    // A plain panel scrolls one pixel a wheel notch unless told a step
    return JBScrollPane(view.component).apply {
      border = JBUI.Borders.empty()
      verticalScrollBar.unitIncrement = JBUI.scale(SCROLL_STEP)
      // Copying what is shown on a scroll leaves stale copies of the app's transparent widgets
      viewport.scrollMode = JViewport.SIMPLE_SCROLL_MODE
    }
  }

  override fun isModified(): Boolean = hasApplyButton && service<PendingSettings>().isModified

  override fun apply() {
    if (hasApplyButton) {
      service<PendingSettings>().apply()
    }
  }

  override fun disposeUIResources() {
    service<PendingSettings>().clear()
    shownBy?.surfaces?.close(surface)
    shownBy = null
  }

  private fun focusedProject(): Project? =
    IdeFocusManager
      .getGlobalInstance()
      .lastFocusedFrame
      ?.project
      ?.takeUnless { it.isDisposed }
      ?: ProjectManager.getInstance().openProjects.firstOrNull { !it.isDisposed }

  private companion object {
    const val NO_PROJECT_TEXT = "Open a project to change these settings"

    /** How far one wheel notch scrolls a page, in unscaled pixels: about a line of text. */
    const val SCROLL_STEP = 16
  }
}
