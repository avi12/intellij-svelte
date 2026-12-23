package com.avi12.intellijsvelte.wire

import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.JsonWriter
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson

/** One frame per line: a frame with a `type` is a request, one without is the answer to the request of that `id`. */
internal object FrameCodec {
  fun decode(line: String): Frame {
    val json = JsonReader(line).readDocument()
    if (json !is JsonObject) {
      throw FrameException("A frame must be an object")
    }
    val id = json.member(Field.ID).intOrNull() ?: throw FrameException("A frame needs an integer id")
    val type = json.member(Field.TYPE).stringOrNull()
    val isResponse = type == null
    if (isResponse) {
      val error = json.member(Field.ERROR).stringOrNull()
      val missing = json.member(Field.MISSING).stringOrNull()
      return ResponseFrame(id, json.member(Field.RESPONSE), error?.let { Failure(it, missing) })
    }
    return RequestFrame(id, type, json.member(Field.DATA), json.member(Field.TIMESTAMP).doubleOrNull())
  }

  fun encode(frame: Frame): String {
    val members = linkedMapOf<String, JsonValue>(Field.ID to frame.id.toJson())
    when (frame) {
      is RequestFrame -> {
        members[Field.TYPE] = frame.type.toJson()
        members[Field.DATA] = frame.data
        frame.timestamp?.let { members[Field.TIMESTAMP] = JsonNumber(it) }
      }

      is ResponseFrame -> {
        val failure = frame.failure
        val isSuccess = failure == null
        if (isSuccess) {
          members[Field.RESPONSE] = frame.response
        } else {
          members[Field.ERROR] = failure.reason.toJson()
          failure.missing?.let { members[Field.MISSING] = it.toJson() }
        }
      }
    }
    return JsonWriter.write(JsonObject(members))
  }
}
