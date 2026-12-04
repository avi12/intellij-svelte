package com.avi12.intellijsvelte.templates

import com.avi12.intellijsvelte.process.HostService
import com.intellij.ide.util.projectWizard.SettingsStep
import com.intellij.openapi.components.service
import com.intellij.openapi.project.ProjectManager
import com.intellij.openapi.ui.TextFieldWithBrowseButton
import com.intellij.openapi.ui.ValidationInfo
import com.intellij.platform.ProjectGeneratorPeer
import com.intellij.ui.components.JBPanel
import java.awt.BorderLayout
import java.awt.event.HierarchyEvent
import javax.swing.JComponent

private const val SURFACE_PREFIX = "projecttemplate:"

/**
 * The step of the New Project wizard: the template's component, drawn by the app of the IDE's default project,
 * because the new project does not exist yet. The surface opens when the step is shown and closes with the wizard.
 */
internal class HostProjectPeer(
  private val template: String
) : ProjectGeneratorPeer<Unit> {
  private val defaultProject = ProjectManager.getInstance().defaultProject
  private val states = defaultProject.service<TemplateStates>()
  private var isOpen = false

  private val panel by lazy {
    JBPanel<JBPanel<*>>(BorderLayout()).also { created ->
      created.addHierarchyListener { event -> follow(created, event.changeFlags.toInt()) }
    }
  }

  override fun getComponent(
    myLocationField: TextFieldWithBrowseButton,
    checkValid: Runnable
  ): JComponent = panel

  override fun buildUI(settingsStep: SettingsStep) = settingsStep.addSettingsComponent(panel)

  override fun getSettings() = Unit

  override fun validate(): ValidationInfo? = states.errorOf(template)?.let { ValidationInfo(it) }

  override fun isBackgroundJobRunning(): Boolean = false

  override fun addSettingsListener(listener: ProjectGeneratorPeer.SettingsListener) {
    states.listen(template) { listener.stateChanged(states.errorOf(template) == null) }
  }

  private fun follow(
    shown: JComponent,
    changes: Int
  ) {
    val hasShowingChanged = changes and HierarchyEvent.SHOWING_CHANGED != 0
    val hasDisplayabilityChanged = changes and HierarchyEvent.DISPLAYABILITY_CHANGED != 0
    val isNowShowing = hasShowingChanged && shown.isShowing
    if (isNowShowing) {
      open(shown)
    }
    val isNowGone = hasDisplayabilityChanged && !shown.isDisplayable
    if (isNowGone) {
      close(shown)
    }
  }

  private fun open(shown: JComponent) {
    if (isOpen) {
      return
    }
    isOpen = true
    val host = defaultProject.service<HostService>()
    shown.add(host.surfaces.open(SURFACE_PREFIX + template).component, BorderLayout.CENTER)
    host.ensureStarted()
  }

  private fun close(shown: JComponent) {
    if (!isOpen) {
      return
    }
    isOpen = false
    shown.removeAll()
    defaultProject.service<HostService>().surfaces.close(SURFACE_PREFIX + template)
    states.forget(template)
  }
}
