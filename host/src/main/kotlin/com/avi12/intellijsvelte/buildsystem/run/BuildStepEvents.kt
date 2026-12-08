package com.avi12.intellijsvelte.buildsystem.run

import com.intellij.build.events.BuildEvent
import com.intellij.build.events.EventResult
import com.intellij.build.events.FinishEvent
import com.intellij.build.events.OutputBuildEvent
import com.intellij.build.events.ProgressBuildEvent
import com.intellij.build.events.StartEvent
import com.intellij.build.events.impl.FailureResultImpl
import com.intellij.build.events.impl.SkippedResultImpl
import com.intellij.build.events.impl.SuccessResultImpl
import com.intellij.execution.process.ProcessOutputType

private const val PROGRESS_UNIT = "steps"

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
