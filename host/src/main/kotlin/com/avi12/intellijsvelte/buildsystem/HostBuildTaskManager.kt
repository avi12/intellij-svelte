package com.avi12.intellijsvelte.buildsystem

import com.avi12.intellijsvelte.buildsystem.run.BuildRun
import com.avi12.intellijsvelte.buildsystem.run.BuildRuns
import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.components.service
import com.intellij.openapi.externalSystem.model.ExternalSystemException
import com.intellij.openapi.externalSystem.model.settings.ExternalSystemExecutionSettings
import com.intellij.openapi.externalSystem.model.task.ExternalSystemTaskId
import com.intellij.openapi.externalSystem.model.task.ExternalSystemTaskNotificationListener
import com.intellij.openapi.externalSystem.task.ExternalSystemTaskManager
import com.intellij.openapi.progress.ProcessCanceledException
import com.intellij.openapi.project.Project
import java.util.concurrent.CancellationException
import java.util.concurrent.ExecutionException

private fun requestOf(
  run: BuildRun,
  provider: String,
  projectPath: String,
  settings: ExternalSystemExecutionSettings
): JsonObject =
  jsonObject(
    Field.RUN_ID to run.runId.toJson(),
    Field.PROVIDER to provider.toJson(),
    Field.PROJECT_PATH to projectPath.toJson(),
    Field.TASKS to JsonArray(settings.tasks.map { it.toJson() }),
    Field.ARGS to JsonArray(settings.arguments.map { it.toJson() }),
    Field.ENV to JsonObject(LinkedHashMap(settings.env.mapValues { it.value.toJson() }))
  )

/**
 * Has the app run tasks; the IDE calls it on a background thread, and makes one per generated subclass. A stop tells
 * the app and ends the wait at once.
 */
open class HostBuildTaskManager(
  private val provider: String
) : ExternalSystemTaskManager<ExternalSystemExecutionSettings>,
  HostExtension {
  override fun executeTasks(
    projectPath: String,
    id: ExternalSystemTaskId,
    settings: ExternalSystemExecutionSettings,
    listener: ExternalSystemTaskNotificationListener
  ) {
    val project = id.findProject() ?: throw ExternalSystemException("The project is closed")
    val runs = project.service<BuildRuns>()
    val run = runs.start(id, listener)
    try {
      val data = requestOf(run, provider, projectPath, settings)
      val answer = NodeQuery.request(project, MessageType.RUN_BUILD_TASKS, data)
      run.answer = answer
      val reply =
        try {
          answer.get()
        } catch (stopped: CancellationException) {
          throw ProcessCanceledException(stopped)
        } catch (failure: ExecutionException) {
          throw ExternalSystemException(failure.cause ?: failure)
        }
      reply
        .member(Field.ERROR)
        .stringOrNull()
        ?.let { throw ExternalSystemException(it) }
    } finally {
      runs.end(run)
    }
  }

  override fun cancelTask(
    taskId: ExternalSystemTaskId,
    listener: ExternalSystemTaskNotificationListener
  ): Boolean {
    val project: Project = taskId.findProject() ?: return false
    val run = project.service<BuildRuns>().find(taskId) ?: return false
    project.service<HostService>().send(MessageType.CANCEL_BUILD_TASKS, jsonObject(Field.RUN_ID to run.runId.toJson()))
    return run.answer?.cancel(true) ?: false
  }
}
