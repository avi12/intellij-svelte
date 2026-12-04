package com.avi12.intellijsvelte.checkin

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field

/** A commit as the app is told of it. */
internal data class CheckinCommit(
  val message: String,
  val files: List<String>
) {
  fun toRequest(
    provider: String,
    vararg more: Pair<String, JsonValue>
  ): JsonValue =
    jsonObject(
      Field.PROVIDER to provider.toJson(),
      Field.MESSAGE to message.toJson(),
      Field.FILES to JsonArray(files.map { it.toJson() }),
      *more
    )
}
