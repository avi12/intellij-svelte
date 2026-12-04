package com.avi12.intellijsvelte.buildtool

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.application.EDT
import com.intellij.openapi.components.service
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** The build tools the app names, registered with the IDE's auto-reload. */
internal fun buildToolHandlers(context: IdeContext): Map<String, IdeHandler> =
  mapOf(
    MessageType.SET_BUILD_TOOLS to { data ->
      val tools = BuildToolSpec.parseAll(data.member(Field.TOOLS))
      withContext(Dispatchers.EDT) { context.project.service<BuildToolRegistry>().set(tools) }
      JsonNull
    }
  )
