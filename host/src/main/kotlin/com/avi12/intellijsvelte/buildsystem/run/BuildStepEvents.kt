package com.avi12.intellijsvelte.buildsystem.run

import com.intellij.build.FilePosition
import com.intellij.build.events.BuildEvent
import com.intellij.build.events.EventResult
import com.intellij.build.events.FileMessageEvent
import com.intellij.build.events.FinishEvent
import com.intellij.build.events.MessageEvent
import com.intellij.build.events.OutputBuildEvent
import com.intellij.build.events.ProgressBuildEvent
import com.intellij.build.events.StartEvent
import com.intellij.build.events.impl.FailureResultImpl
import com.intellij.build.events.impl.SkippedResultImpl
import com.intellij.build.events.impl.SuccessResultImpl
import com.intellij.execution.process.ProcessOutputType
import java.nio.file.Path

private const val PROGRESS_UNIT = "steps"
private const val PROBLEM_GROUP = "Problems"

private fun resultOf(report: StepReport): EventResult =
  when (report.status) {
    StepStatus.FAILURE -> FailureResultImpl(report.message ?: report.title)
    StepStatus.SKIPPED -> SkippedResultImpl()
    else -> SuccessResultImpl()
  }

/** The Build tool window's event for what happened to a step; [idOf] names a step of the app in the tree. */
internal fun StepEvent.toBuildEvent(idOf: (String?) -> Any): BuildEvent {
  val id = idOf(report.stepId)
  val parent = idOf(report.parentId)
  val time = System.currentTimeMillis()
  val title = report.title
  return when (this) {
    is StepEvent.Started -> {
      StartEvent
        .builder(id, title)
        .withParentId(parent)
        .withTime(time)
        .build()
    }

    is StepEvent.Progressed -> {
      ProgressBuildEvent
        .builder(id, title)
        .withParentId(parent)
        .withTime(time)
        .withTotal(progress.total)
        .withProgress(progress.done)
        .withUnit(PROGRESS_UNIT)
        .build()
    }

    is StepEvent.Finished -> {
      FinishEvent
        .builder(id, title, resultOf(report))
        .withParentId(parent)
        .withTime(time)
        .build()
    }
  }
}

/** The Build tool window's event for text a step wrote. */
internal fun outputEvent(
  stepId: Any,
  text: String,
  isError: Boolean
): BuildEvent =
  OutputBuildEvent
    .builder(text)
    .withParentId(stepId)
    .withOutputType(
      if (isError) {
        ProcessOutputType.STDERR
      } else {
        ProcessOutputType.STDOUT
      }
    ).build()

/** The Build tool window's node for a problem: grouped under its file, and a click opens the line. */
internal fun problemEvent(
  parent: Any,
  problem: ProblemReport
): BuildEvent {
  val kind =
    when (problem.severity) {
      "warning" -> MessageEvent.Kind.WARNING
      "info" -> MessageEvent.Kind.INFO
      else -> MessageEvent.Kind.ERROR
    }
  val position = FilePosition(Path.of(problem.path), problem.line, problem.column)
  return FileMessageEvent
    .builder(problem.message, kind, position)
    .withParentId(parent)
    .withGroup(PROBLEM_GROUP)
    .withDescription(problem.detail ?: problem.message)
    .build()
}
