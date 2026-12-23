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

/** The answer to the request of the same [id]: what it returned, or the [failure] it ended with. */
internal data class ResponseFrame(
  override val id: Int,
  val response: JsonValue = JsonNull,
  val failure: Failure? = null
) : Frame

/** Why a request has no answer: in words, and when it is because the project lacks something, which [Capability]. */
internal data class Failure(
  val reason: String,
  val missing: String? = null
)

internal class FrameException(
  message: String
) : IllegalArgumentException(message)
