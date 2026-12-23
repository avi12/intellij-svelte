package com.avi12.intellijsvelte.buildsystem

import com.avi12.intellijsvelte.buildsystem.graph.projectNode
import com.avi12.intellijsvelte.buildsystem.graph.readGraph
import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.externalSystem.model.DataNode
import com.intellij.openapi.externalSystem.model.ExternalSystemException
import com.intellij.openapi.externalSystem.model.project.ProjectData
import com.intellij.openapi.externalSystem.model.settings.ExternalSystemExecutionSettings
import com.intellij.openapi.externalSystem.model.task.ExternalSystemTaskId
import com.intellij.openapi.externalSystem.model.task.ExternalSystemTaskNotificationListener
import com.intellij.openapi.externalSystem.service.project.ExternalSystemProjectResolver
import com.intellij.openapi.progress.ProcessCanceledException
import java.util.concurrent.CancellationException
import java.util.concurrent.CompletableFuture
import java.util.concurrent.ConcurrentHashMap

private const val RESOLVE_TIMEOUT_MILLISECONDS = 600_000L

/** Asks the app for a project; the IDE runs it on a background thread and makes one per generated subclass. */
open class HostBuildResolver(
  provider: String,
  systemId: String
) : ExternalSystemProjectResolver<ExternalSystemExecutionSettings>,
  HostExtension {
  private val spec = BuildSystemSpec(provider, systemId)
  private val running = ConcurrentHashMap<ExternalSystemTaskId, CompletableFuture<JsonValue>>()

  // The IDE still calls the overload without a policy for its default
  override fun resolveProjectInfo(
    id: ExternalSystemTaskId,
    projectPath: String,
    isPreviewMode: Boolean,
    settings: ExternalSystemExecutionSettings?,
    listener: ExternalSystemTaskNotificationListener
  ): DataNode<ProjectData> {
    val project = id.findProject() ?: throw ExternalSystemException("The project is closed")
    val request = jsonObject(Field.PROVIDER to spec.provider.toJson(), Field.PROJECT_PATH to projectPath.toJson())
    val answer = NodeQuery.request(project, MessageType.RESOLVE_BUILD_PROJECT, request)
    running[id] = answer
    val reply =
      try {
        NodeQuery.await(answer, RESOLVE_TIMEOUT_MILLISECONDS)
      } catch (cancelled: CancellationException) {
        // What the IDE knows a cancelled task by; any other exception shows as a sync that failed
        throw cancelled as? ProcessCanceledException ?: ProcessCanceledException(cancelled)
      } finally {
        running.remove(id)
      }
    val resolved = reply ?: throw ExternalSystemException("The app did not answer: see the IDE log")
    resolved
      .member(Field.ERROR)
      .stringOrNull()
      ?.let { throw ExternalSystemException(it) }
    return projectNode(readGraph(resolved.member(Field.PROJECT), projectPath), spec.id, projectPath)
  }

  override fun cancelTask(
    taskId: ExternalSystemTaskId,
    listener: ExternalSystemTaskNotificationListener
  ): Boolean = running[taskId]?.cancel(true) ?: false
}
