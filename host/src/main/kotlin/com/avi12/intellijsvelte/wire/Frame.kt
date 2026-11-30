package com.avi12.intellijsvelte.wire

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue

internal sealed interface Frame {
  val id: Int
}

internal data class RequestFrame(
  override val id: Int,
  val type: String,
  val data: JsonValue = JsonNull,
  val timestamp: Double? = null
) : Frame

internal data class ResponseFrame(
  override val id: Int,
  val response: JsonValue = JsonNull,
  val error: String? = null
) : Frame

internal class FrameException(
  message: String
) : IllegalArgumentException(message)
