package com.avi12.intellijsvelte.settings

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.projects.projectOfCall
import com.avi12.intellijsvelte.surface.SurfaceView
import com.intellij.openapi.components.service
import com.intellij.openapi.options.Configurable
import com.intellij.openapi.project.Project
import com.intellij.ui.components.JBLabel
import com.intellij.ui.components.JBScrollPane
import com.intellij.util.ui.JBUI
import javax.swing.JComponent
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
 * Two Settings windows can show one page at a time, each in the app of its own project, so each closes only what it
 * opened itself.
 *
 * @param project The project of a project-level page, or null for a page of the IDE, which is shown by the app of
 *   the project last worked in.
 */
open class HostConfigurable(
  private val surface: String,
  private val project: Project?,
  private val hasApplyButton: Boolean = false
) : Configurable,
  Configurable.NoScroll,
  HostExtension {
  private var shown: Shown? = null

  private class Shown(
    val project: Project,
    val host: HostService,
    val view: SurfaceView
  )

  override fun getDisplayName(): String {
    val pages =
      Configurable.APPLICATION_CONFIGURABLE.extensionList +
        project?.let { Configurable.PROJECT_CONFIGURABLE.getExtensions(it).toList() }.orEmpty()
    return pages.firstOrNull { it.instanceClass == javaClass.name }?.displayName ?: surface
  }

  override fun createComponent(): JComponent {
    closeShown()
    val owner = project ?: projectOfCall() ?: return JBLabel(NO_PROJECT_TEXT, SwingConstants.CENTER)
    val host = owner.service<HostService>()
    val view = host.surfaces.open(surface)
    shown = Shown(owner, host, view)
    host.ensureStarted()
    // A scroll pane of the page's own: the dialog's does not follow a page whose height changes after it is shown
    // A plain panel scrolls one pixel a wheel notch unless told a step
    return JBScrollPane(view.component).apply {
      border = JBUI.Borders.empty()
      verticalScrollBar.unitIncrement = JBUI.scale(SCROLL_STEP)
    }
  }

  override fun isModified(): Boolean = hasApplyButton && pending()?.isModified == true

  override fun apply() {
    if (hasApplyButton) {
      pending()?.apply()
    }
  }

  override fun disposeUIResources() {
    pending()?.clear()
    closeShown()
  }

  private fun pending(): PendingSettings? = shown?.project?.takeUnless { it.isDisposed }?.service()

  private fun closeShown() {
    shown?.let { it.host.surfaces.closeView(surface, it.view) }
    shown = null
  }

  private companion object {
    const val NO_PROJECT_TEXT = "Open a project, or click in the one you mean, then open these settings again"

    /** How far one wheel notch scrolls a page, in unscaled pixels: about a line of text. */
    const val SCROLL_STEP = 16
  }
}
