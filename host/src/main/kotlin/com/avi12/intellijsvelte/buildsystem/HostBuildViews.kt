package com.avi12.intellijsvelte.buildsystem

import com.intellij.openapi.externalSystem.service.execution.AbstractExternalSystemTaskConfigurationType
import com.intellij.openapi.externalSystem.service.task.ui.AbstractExternalSystemToolWindowFactory
import com.intellij.openapi.project.DumbAware
import com.intellij.openapi.project.Project

/** The run configurations of one build system's tasks; the build writes a subclass per entrypoint. */
open class HostBuildConfigurationType(
  provider: String,
  systemId: String
) : AbstractExternalSystemTaskConfigurationType(BuildSystemSpec(provider, systemId).id),
  DumbAware {
  // The IDE locks the settings of a configuration that says no for as long as the project has no index
  override fun isEditableInDumbMode(): Boolean = true
}

/** The tool window that lists one build system's projects and tasks; the build writes a subclass per entrypoint. */
abstract class HostBuildToolWindowFactory(
  provider: String,
  systemId: String
) : AbstractExternalSystemToolWindowFactory(BuildSystemSpec(provider, systemId).id) {
  protected abstract fun settingsOf(project: Project): HostBuildSettings

  final override fun getSettings(project: Project) = settingsOf(project)
}
