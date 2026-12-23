package com.avi12.intellijsvelte.buildsystem

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.openapi.externalSystem.ExternalSystemModulePropertyManager
import com.intellij.openapi.externalSystem.model.ProjectKeys
import com.intellij.openapi.externalSystem.model.execution.ExternalSystemTaskExecutionSettings
import com.intellij.openapi.externalSystem.service.execution.ProgressExecutionMode
import com.intellij.openapi.externalSystem.service.project.ProjectDataManager
import com.intellij.openapi.externalSystem.task.TaskCallback
import com.intellij.openapi.externalSystem.util.ExternalSystemApiUtil
import com.intellij.openapi.externalSystem.util.ExternalSystemUtil
import com.intellij.openapi.externalSystem.util.task.TaskExecutionSpec
import com.intellij.openapi.module.Module
import com.intellij.openapi.project.Project
import com.intellij.task.ModuleBuildTask
import com.intellij.task.ProjectTask
import com.intellij.task.ProjectTaskContext
import com.intellij.task.ProjectTaskRunner
import com.intellij.task.TaskRunnerResults
import org.jetbrains.concurrency.AsyncPromise
import org.jetbrains.concurrency.Promise
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger

/** The group of tasks that Build Project runs; it mirrors `BUILD_TASK_GROUP` of the TypeScript library. */
private const val BUILD_GROUP = "build"

/**
 * Makes the IDE's Build Project (Ctrl+F9, the Build menu) run the `build` group tasks of the build system's modules.
 * Linked projects run side by side, each as one run of its own. A module with no such task is left to the IDE.
 */
open class HostBuildProjectTaskRunner(
  provider: String,
  systemId: String
) : ProjectTaskRunner(),
  HostExtension {
  private val spec = BuildSystemSpec(provider, systemId)

  private fun linkedPathOf(module: Module): String? {
    val properties = ExternalSystemModulePropertyManager.getInstance(module)
    return properties.getLinkedProjectPath().takeIf { properties.getExternalSystemId() == spec.id.id }
  }

  private fun buildTasksOf(
    project: Project,
    path: String
  ): List<String> {
    val structure =
      ProjectDataManager
        .getInstance()
        .getExternalProjectData(project, spec.id, path)
        ?.externalProjectStructure ?: return emptyList()
    return ExternalSystemApiUtil
      .findAllRecursively(structure, ProjectKeys.TASK)
      .map { it.data }
      .filter { it.group == BUILD_GROUP }
      .map { it.name }
  }

  private fun runsOf(
    project: Project,
    tasks: Array<out ProjectTask>
  ): Map<String, List<String>> =
    tasks
      .filterIsInstance<ModuleBuildTask>()
      .mapNotNull { linkedPathOf(it.module) }
      .distinct()
      .associateWith { buildTasksOf(project, it) }
      .filterValues { it.isNotEmpty() }

  override fun canRun(
    project: Project,
    projectTask: ProjectTask,
    context: ProjectTaskContext?
  ): Boolean = runsOf(project, arrayOf(projectTask)).isNotEmpty()

  override fun run(
    project: Project,
    context: ProjectTaskContext,
    vararg tasks: ProjectTask
  ): Promise<Result> {
    val promise = AsyncPromise<Result>()
    val runs = runsOf(project, tasks)
    if (runs.isEmpty()) {
      promise.setResult(TaskRunnerResults.SUCCESS)
      return promise
    }

    val remaining = AtomicInteger(runs.size)
    val hasFailed = AtomicBoolean(false)

    fun ended(isSuccess: Boolean) {
      if (!isSuccess) {
        hasFailed.set(true)
      }
      val isLast = remaining.decrementAndGet() == 0
      if (!isLast) {
        return
      }

      promise.setResult(
        if (hasFailed.get()) {
          TaskRunnerResults.FAILURE
        } else {
          TaskRunnerResults.SUCCESS
        }
      )
    }

    for ((path, names) in runs) {
      val settings =
        ExternalSystemTaskExecutionSettings().also {
          it.externalProjectPath = path
          it.taskNames = names
          it.externalSystemIdString = spec.id.toString()
        }
      val callback =
        object : TaskCallback {
          override fun onSuccess() = ended(true)

          override fun onFailure() = ended(false)
        }
      ExternalSystemUtil.runTask(
        TaskExecutionSpec
          .create()
          .withProject(project)
          .withSystemId(spec.id)
          .withSettings(settings)
          .withProgressExecutionMode(ProgressExecutionMode.IN_BACKGROUND_ASYNC)
          .withCallback(callback)
          .build()
      )
    }
    return promise
  }
}
