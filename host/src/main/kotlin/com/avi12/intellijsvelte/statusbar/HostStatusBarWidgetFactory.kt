package com.avi12.intellijsvelte.statusbar

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.gate.ProjectGateService
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.split.SplitSide
import com.avi12.intellijsvelte.split.splitSide
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.wm.StatusBar
import com.intellij.openapi.wm.StatusBarWidget
import com.intellij.openapi.wm.StatusBarWidgetFactory
import kotlinx.coroutines.CoroutineScope

/**
 * The base of every class the build generates for a `.statusbar` entrypoint: the generated class only names the
 * widget (its id, its name in the status bar's menu, and whether a click opens the app's component).
 */
open class HostStatusBarWidgetFactory(
  private val widgetId: String,
  private val displayName: String,
  private val hasSurface: Boolean
) : StatusBarWidgetFactory,
  HostExtension {
  override fun getId(): String = widgetId

  override fun getDisplayName(): String = displayName

  override fun isAvailable(project: Project): Boolean =
    splitSide() != SplitSide.BACKEND && project.service<ProjectGateService>().isActive

  override fun createWidget(project: Project): StatusBarWidget {
    project.service<HostService>().ensureStarted()
    return HostStatusBarWidget(project, widgetId, hasSurface)
  }

  override fun createWidget(
    project: Project,
    scope: CoroutineScope
  ): StatusBarWidget = createWidget(project)

  override fun canBeEnabledOn(statusBar: StatusBar): Boolean = true
}
