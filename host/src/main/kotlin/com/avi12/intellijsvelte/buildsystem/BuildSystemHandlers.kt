package com.avi12.intellijsvelte.buildsystem

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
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
        ?.output(data.requireString(Field.TEXT), data.member(Field.IS_ERROR).booleanOrNull() == true)
      JsonNull
    }
  )
