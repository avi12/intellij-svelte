package com.avi12.intellijsvelte.buildsystem

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.LanguageKind
import com.intellij.openapi.Disposable
import com.intellij.openapi.externalSystem.autolink.ExternalSystemProjectLinkListener
import com.intellij.openapi.externalSystem.autolink.ExternalSystemUnlinkedProjectAware
import com.intellij.openapi.externalSystem.importing.ImportSpecBuilder
import com.intellij.openapi.externalSystem.model.ProjectSystemId
import com.intellij.openapi.externalSystem.settings.ExternalSystemSettingsListener
import com.intellij.openapi.externalSystem.util.ExternalSystemUtil
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile

/** Has the IDE offer to load a folder that holds the project file; the build writes a subclass per entrypoint. */
abstract class HostUnlinkedBuildAware(
  provider: String,
  systemId: String
) : ExternalSystemUnlinkedProjectAware,
  HostExtension {
  private val spec = BuildSystemSpec(provider, systemId)

  protected abstract fun settingsOf(project: Project): HostBuildSettings

  override val systemId: ProjectSystemId get() = spec.id

  override fun isBuildFile(
    project: Project,
    buildFile: VirtualFile
  ): Boolean {
    val isActive = LanguageKind.BUILD_SYSTEM.active(project).any { it.provider == spec.provider }
    return isActive && !buildFile.isDirectory && buildFile.name == spec.projectFile
  }

  override fun isLinkedProject(
    project: Project,
    externalProjectPath: String
  ): Boolean = settingsOf(project).getLinkedProjectSettings(externalProjectPath) != null

  override suspend fun linkAndLoadProjectAsync(
    project: Project,
    externalProjectPath: String
  ) {
    val linked = HostBuildProjectSettings()
    linked.externalProjectPath = externalProjectPath
    settingsOf(project).linkProject(linked)
    ExternalSystemUtil.refreshProject(externalProjectPath, ImportSpecBuilder(project, spec.id))
  }

  override suspend fun unlinkProject(
    project: Project,
    externalProjectPath: String
  ) {
    settingsOf(project).unlinkExternalProject(externalProjectPath)
  }

  override fun subscribe(
    project: Project,
    listener: ExternalSystemProjectLinkListener,
    parentDisposable: Disposable
  ) {
    val settings = settingsOf(project)
    // Before listening: the IDE hears of the relink through its own listeners
    settings.relinkWhenWatchedAgain()
    settings.subscribe(
      object : ExternalSystemSettingsListener<HostBuildProjectSettings> {
        override fun onProjectsLinked(settings: Collection<HostBuildProjectSettings>) {
          settings.forEach { listener.onProjectLinked(it.externalProjectPath) }
        }

        override fun onProjectsUnlinked(linkedProjectPaths: Set<String>) {
          linkedProjectPaths.forEach(listener::onProjectUnlinked)
        }
      },
      parentDisposable
    )
  }
}
