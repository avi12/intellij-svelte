package com.avi12.intellijsvelte.buildsystem.run

import com.avi12.intellijsvelte.ide.SessionResources
import com.avi12.intellijsvelte.json.JsonValue
import com.intellij.execution.process.ProcessOutputType
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.openapi.externalSystem.model.task.ExternalSystemTaskId
import com.intellij.openapi.externalSystem.model.task.ExternalSystemTaskNotificationListener
import com.intellij.openapi.externalSystem.model.task.event.ExternalSystemBuildEvent
import com.intellij.openapi.project.Project
import java.util.concurrent.CompletableFuture
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger

/** One run of tasks the app is working on: who hears its output, and its answer. */
internal class BuildRun(
  val runId: String,
  val taskId: ExternalSystemTaskId,
  private val listener: ExternalSystemTaskNotificationListener
) {
  @Volatile var answer: CompletableFuture<JsonValue>? = null

  private val tracker = StepTracker()

  private fun idOf(stepId: String?): Any = stepId?.let { "$runId:$it" } ?: taskId

  fun step(report: StepReport) {
    for (event in tracker.next(report)) {
      listener.onStatusChange(ExternalSystemBuildEvent(taskId, event.toBuildEvent(::idOf)))
    }
  }

  fun problem(problem: ProblemReport) {
    val event = problemEvent(idOf(problem.stepId), problem)
    listener.onStatusChange(ExternalSystemBuildEvent(taskId, event))
  }

  fun output(
    text: String,
    isError: Boolean,
    stepId: String?
  ) {
    stepId?.let {
      listener.onStatusChange(ExternalSystemBuildEvent(taskId, outputEvent(idOf(it), text, isError)))
      return
    }

    val type =
      if (isError) {
        ProcessOutputType.STDERR
      } else {
        ProcessOutputType.STDOUT
      }
    listener.onTaskOutput(taskId, text, type)
  }
}

/** The runs of the project's build tasks; one whose app ended is failed, so the IDE never waits for it. */
@Service(Service.Level.PROJECT)
internal class BuildRuns(
  project: Project
) {
  private val runs = ConcurrentHashMap<String, BuildRun>()
  private val ids = AtomicInteger()

  init {
    project.service<SessionResources>().onEnd {
      runs.values.forEach { it.answer?.completeExceptionally(IllegalStateException("The app's process ended")) }
    }
  }

  fun start(
    taskId: ExternalSystemTaskId,
    listener: ExternalSystemTaskNotificationListener
  ): BuildRun {
    val run = BuildRun("build-${ids.incrementAndGet()}", taskId, listener)
    runs[run.runId] = run
    return run
  }

  fun find(runId: String): BuildRun? = runs[runId]

  fun find(taskId: ExternalSystemTaskId): BuildRun? = runs.values.firstOrNull { it.taskId == taskId }

  fun end(run: BuildRun) {
    runs.remove(run.runId)
  }
}
