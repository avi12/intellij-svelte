package com.avi12.intellijsvelte.run.before

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.execution.BeforeRunTask
import com.intellij.execution.BeforeRunTaskProvider
import com.intellij.execution.configurations.RunConfiguration
import com.intellij.execution.runners.ExecutionEnvironment
import com.intellij.notification.Notification
import com.intellij.notification.NotificationType
import com.intellij.notification.Notifications
import com.intellij.openapi.actionSystem.DataContext
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Key
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit

/** The "Before launch" entry of one configuration. */
class HostBeforeRunTask internal constructor(
  id: Key<HostBeforeRunTask>
) : BeforeRunTask<HostBeforeRunTask>(id)

/** A step of "Before launch" the app does; the build writes a subclass per `.before-run` entrypoint. */
open class HostBeforeRunProvider(
  private val project: Project,
  private val provider: String
) : BeforeRunTaskProvider<HostBeforeRunTask>(),
  HostExtension {
  private val settings
    get() =
      LanguageKind.BEFORE_RUN.providers
        .firstOrNull { it.provider == provider }
        ?.settings

  // One key per id for the class's life: the IDE finds a configuration's tasks by this very object
  private val key: Key<HostBeforeRunTask>
    get() {
      val id = settings?.member(Field.ID)?.stringOrNull() ?: provider
      return Keys.byId.computeIfAbsent(id) { Key.create(it) }
    }

  override fun getId(): Key<HostBeforeRunTask> = key

  override fun getName(): String = settings?.member(Field.TITLE)?.stringOrNull() ?: provider

  override fun getDescription(task: HostBeforeRunTask): String = name

  override fun createTask(runConfiguration: RunConfiguration): HostBeforeRunTask =
    HostBeforeRunTask(key).also {
      it.isEnabled = settings?.member(Field.IS_ADDED_BY_DEFAULT)?.booleanOrNull() == true
    }

  /** The IDE calls this off the UI thread and starts the configuration only when it answers true. */
  override fun executeTask(
    context: DataContext,
    configuration: RunConfiguration,
    environment: ExecutionEnvironment,
    task: HostBeforeRunTask
  ): Boolean {
    val answer =
      NodeQuery.request(
        project,
        MessageType.BEFORE_RUN_TASK,
        jsonObject(
          Field.PROVIDER to provider.toJson(),
          Field.CONFIGURATION_NAME to configuration.name.toJson(),
          Field.PROJECT_PATH to project.basePath.toJson()
        )
      )
    val value =
      NodeQuery.await(answer, TimeUnit.MINUTES.toMillis(TIMEOUT_MINUTES))
        ?: return refused("$name did not finish")
    return value.member(Field.PROBLEM).stringOrNull()?.let(::refused) ?: true
  }

  /** Says why the configuration does not start. */
  private fun refused(problem: String): Boolean {
    Notifications.Bus.notify(
      Notification(HostSettings.notificationGroup, name, problem, NotificationType.ERROR),
      project
    )
    return false
  }

  private object Keys {
    val byId = ConcurrentHashMap<String, Key<HostBeforeRunTask>>()
  }

  private companion object {
    const val TIMEOUT_MINUTES = 30L
  }
}
