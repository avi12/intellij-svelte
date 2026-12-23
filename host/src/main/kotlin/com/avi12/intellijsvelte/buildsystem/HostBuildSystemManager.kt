package com.avi12.intellijsvelte.buildsystem

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.openapi.externalSystem.ExternalSystemAutoImportAware
import com.intellij.openapi.externalSystem.ExternalSystemManager
import com.intellij.openapi.externalSystem.model.ProjectSystemId
import com.intellij.openapi.externalSystem.model.settings.ExternalSystemExecutionSettings
import com.intellij.openapi.fileChooser.FileChooserDescriptor
import com.intellij.openapi.fileChooser.FileChooserDescriptorFactory
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Pair
import com.intellij.util.Function
import java.io.File

/** One build system as the IDE knows it; the build writes a subclass per `.buildsystem` entrypoint. */
abstract class HostBuildSystemManager(
  provider: String,
  systemId: String
) : ExternalSystemManager<
    HostBuildProjectSettings,
    HostBuildSettingsListener,
    HostBuildSettings,
    HostBuildLocalSettings,
    ExternalSystemExecutionSettings
  >,
  ExternalSystemAutoImportAware,
  HostExtension {
  private val spec = BuildSystemSpec(provider, systemId)

  protected abstract fun settingsOf(project: Project): HostBuildSettings

  protected abstract fun localSettingsOf(project: Project): HostBuildLocalSettings

  override fun getSystemId(): ProjectSystemId = spec.id

  override fun getSettingsProvider(): Function<Project, HostBuildSettings> = Function { settingsOf(it) }

  override fun getLocalSettingsProvider(): Function<Project, HostBuildLocalSettings> = Function { localSettingsOf(it) }

  override fun getExecutionSettingsProvider(): Function<Pair<Project, String>, ExternalSystemExecutionSettings> =
    Function { ExternalSystemExecutionSettings() }

  override fun getExternalProjectDescriptor(): FileChooserDescriptor =
    FileChooserDescriptorFactory.createSingleFolderDescriptor()

  override fun enhanceRemoteProcessing(parameters: com.intellij.execution.configurations.SimpleJavaParameters) = Unit

  // A change of the project file of a linked project is what offers to load the changes
  override fun getAffectedExternalProjectPath(
    changedPath: String,
    project: Project
  ): String? {
    val changed = File(changedPath)
    val isProjectFile = changed.name == spec.projectFile
    val folder = changed.parent?.replace('\\', '/')?.takeIf { isProjectFile } ?: return null
    return folder.takeIf { settingsOf(project).getLinkedProjectSettings(it) != null }
  }
}
