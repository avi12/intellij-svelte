package com.avi12.intellijsvelte.buildtool

import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.Disposable
import com.intellij.openapi.components.service
import com.intellij.openapi.externalSystem.autoimport.ExternalSystemProjectAware
import com.intellij.openapi.externalSystem.autoimport.ExternalSystemProjectId
import com.intellij.openapi.externalSystem.autoimport.ExternalSystemProjectListener
import com.intellij.openapi.externalSystem.autoimport.ExternalSystemProjectReloadContext
import com.intellij.openapi.externalSystem.autoimport.ExternalSystemRefreshStatus
import com.intellij.openapi.externalSystem.model.ProjectSystemId
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Disposer
import java.nio.file.Path
import java.util.concurrent.CopyOnWriteArrayList

private const val SYSTEM_PREFIX = "INTELLIJ_SVELTE_"

/** One build tool as the IDE's auto-reload sees it: the files it watches, and a reload the app does. */
internal class HostProjectAware(
  private val project: Project,
  spec: BuildToolSpec
) : ExternalSystemProjectAware {
  private val listeners = CopyOnWriteArrayList<ExternalSystemProjectListener>()
  private val folder = project.basePath.orEmpty()

  @Volatile
  var spec: BuildToolSpec = spec

  override val projectId =
    ExternalSystemProjectId(ProjectSystemId(SYSTEM_PREFIX + spec.provider.uppercase(), spec.name), folder)

  override val settingsFiles: Set<String>
    get() =
      spec.settingsFiles
        .map { file -> absolute(file).replace('\\', '/') }
        .toSet()

  private fun absolute(file: String): String =
    Path
      .of(folder)
      .resolve(file)
      .toString()

  override fun subscribe(
    listener: ExternalSystemProjectListener,
    parentDisposable: Disposable
  ) {
    listeners += listener
    Disposer.register(parentDisposable) { listeners -= listener }
  }

  override fun reloadProject(context: ExternalSystemProjectReloadContext) {
    listeners.forEach { it.onProjectReloadStart() }
    val host = project.service<HostService>()
    host.ensureStarted()
    val request =
      jsonObject(
        Field.PROVIDER to spec.provider.toJson(),
        Field.PROJECT_PATH to folder.toJson(),
        Field.IS_EXPLICIT to context.isExplicitReload.toJson()
      )
    // Never waited for: the IDE is told the outcome when the app answers
    host.messenger.request(MessageType.RELOAD_BUILD_TOOL, request).whenComplete { _, failure ->
      val hasFailed = failure != null
      val status =
        when {
          hasFailed -> ExternalSystemRefreshStatus.FAILURE
          else -> ExternalSystemRefreshStatus.SUCCESS
        }
      listeners.forEach { it.onProjectReloadFinish(status) }
    }
  }

  fun settingsFilesChanged() {
    listeners.forEach { it.onSettingsFilesListChange() }
  }
}
