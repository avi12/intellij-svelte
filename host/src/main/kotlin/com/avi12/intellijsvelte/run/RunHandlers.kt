package com.avi12.intellijsvelte.run

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonShapeException
import com.avi12.intellijsvelte.json.JsonWriter
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.process.onUiThread
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.components.service

/** What the app asks and tells about the run configuration editors on screen. */
internal fun runHandlers(context: IdeContext): Map<String, IdeHandler> {
  fun editorAt(surface: String) = context.project.service<RunEditors>().require(surface)
  return mapOf<String, IdeHandler>(
    MessageType.READ_RUN_EDITOR to { data -> editorAt(data.requireString(Field.SURFACE)).state() },
    MessageType.CHANGE_RUN_EDITOR to { data ->
      val editor = editorAt(data.requireString(Field.SURFACE))
      val options =
        data.member(Field.OPTIONS) as? JsonObject
          ?: throw JsonShapeException("'${Field.OPTIONS}' must be an object")
      val problem = data.member(Field.PROBLEM).stringOrNull()
      val isEdit = data.member(Field.IS_EDIT).booleanOrNull() ?: false
      onUiThread(context.project) { editor.change(JsonWriter.write(options), problem, isEdit) }
      JsonNull
    }
  )
}
