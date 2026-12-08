package com.avi12.intellijsvelte.buildsystem

import com.avi12.intellijsvelte.buildsystem.run.BuildRuns
import com.avi12.intellijsvelte.buildsystem.run.StepProgress
import com.avi12.intellijsvelte.buildsystem.run.StepReport
import com.avi12.intellijsvelte.buildsystem.run.StepStatus
import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.components.service

/** What the app tells of the tasks it runs; output of a run the IDE already ended is dropped. */
internal fun buildSystemHandlers(context: IdeContext): Map<String, IdeHandler> =
  mapOf<String, IdeHandler>(
    MessageType.BUILD_TASK_OUTPUT to { data ->
      context.project
        .service<BuildRuns>()
        .find(data.requireString(Field.RUN_ID))
        ?.output(
          data.requireString(Field.TEXT),
          data.member(Field.IS_ERROR).booleanOrNull() == true,
          data.member(Field.STEP_ID).stringOrNull()
        )
      JsonNull
    },
    MessageType.BUILD_TASK_STEP to { data ->
      context.project
        .service<BuildRuns>()
        .find(data.requireString(Field.RUN_ID))
        ?.step(stepReportOf(data))
      JsonNull
    }
  )

private fun stepReportOf(data: JsonValue): StepReport {
  val progress = data.member(Field.PROGRESS)
  return StepReport(
    stepId = data.requireString(Field.STEP_ID),
    parentId = data.member(Field.PARENT_ID).stringOrNull(),
    title = data.requireString(Field.TITLE),
    status = StepStatus.of(data.member(Field.STATUS).stringOrNull()),
    message = data.member(Field.MESSAGE).stringOrNull(),
    progress =
      progress.takeIf { it is JsonObject }?.let {
        StepProgress(
          it.member(Field.DONE).doubleOrNull()?.toLong() ?: 0,
          it.member(Field.TOTAL).doubleOrNull()?.toLong() ?: 1
        )
      }
  )
}
