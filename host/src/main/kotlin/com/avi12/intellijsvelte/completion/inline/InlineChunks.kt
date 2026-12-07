package com.avi12.intellijsvelte.completion.inline

import com.avi12.intellijsvelte.json.JsonBoolean
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.future.await
import java.util.concurrent.CompletableFuture

internal typealias AskApp = (type: String, data: JsonValue) -> CompletableFuture<JsonValue>

/** How every message about one suggestion names it. */
internal fun requestIdMember(requestId: String): Map<String, JsonValue> = mapOf(Field.REQUEST_ID to requestId.toJson())

/**
 * The pieces of one provider's ghost text, each asked for as the one before arrives. A collector that stops before the
 * end (the user typed on, or its coroutine was cancelled) tells the app, which aborts the provider's `signal`. A
 * question the app fails ends the text.
 */
internal fun inlineChunks(
  requestId: String,
  request: JsonValue,
  ask: AskApp
): Flow<String> {
  val name = JsonObject(requestIdMember(requestId))
  return flow {
    var isFinished = false
    try {
      var chunk = ask(MessageType.INLINE_COMPLETE, request).await()
      while (true) {
        val text = chunk.member(Field.TEXT).stringOrNull()
        if (!text.isNullOrEmpty()) {
          emit(text)
        }
        val isLast = chunk.member(Field.IS_DONE) != JsonBoolean(false)
        if (isLast) {
          break
        }
        chunk = ask(MessageType.NEXT_INLINE_COMPLETION, name).await()
      }
      isFinished = true
    } finally {
      if (!isFinished) {
        ask(MessageType.CANCEL_INLINE_COMPLETION, name)
      }
    }
  }.catch { failure ->
    if (failure !is IllegalStateException) {
      throw failure
    }
  }
}

/** The text of the first provider that has any; the ones after it are not asked. */
internal fun firstWithText(providers: List<Flow<String>>): Flow<String> =
  flow {
    var hasText = false
    for (chunks in providers) {
      chunks.collect {
        hasText = true
        emit(it)
      }
      if (hasText) {
        break
      }
    }
  }
