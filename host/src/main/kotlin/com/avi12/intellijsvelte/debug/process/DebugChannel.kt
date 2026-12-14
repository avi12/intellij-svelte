package com.avi12.intellijsvelte.debug.process

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.run.askRunQuestion
import com.avi12.intellijsvelte.wire.Field
import com.intellij.openapi.project.Project
import java.util.concurrent.CompletableFuture

/** Asks the app about one debug session; the answer arrives on the thread that reads the wire. */
internal class DebugChannel(
  private val project: Project,
  val sessionId: String
) {
  /** The adapter gives a variable a new value, as it said when the session started. */
  @Volatile
  var canSetVariables = false

  fun ask(
    messageType: String,
    fields: Map<String, JsonValue> = emptyMap()
  ): CompletableFuture<JsonValue> {
    val data = JsonObject(mapOf(Field.SESSION_ID to sessionId.toJson()) + fields)
    return askRunQuestion(project, messageType, data)
  }
}
