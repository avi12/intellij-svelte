package com.avi12.intellijsvelte.vcs.requests

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.describeFailure
import com.intellij.openapi.project.Project
import com.intellij.openapi.vcs.VcsException
import java.util.concurrent.CompletableFuture
import java.util.concurrent.TimeUnit

/** How long the app may take: reading a repository, and writing or syncing one. */
internal enum class VcsTimeout(
  val milliseconds: Long
) {
  READ(TimeUnit.MINUTES.toMillis(1)),
  WRITE(TimeUnit.MINUTES.toMillis(10))
}

/** Asks one version control of the app. */
internal class VcsRequests(
  private val project: Project,
  private val provider: String
) {
  /** Sends a question about the version control; any thread, never waits. */
  fun send(
    messageType: String,
    vararg data: Pair<String, JsonValue>
  ): CompletableFuture<JsonValue> =
    NodeQuery.request(project, messageType, jsonObject(Field.PROVIDER to provider.toJson(), *data))

  /** The answer, waited for off the UI thread; the user's Cancel ends the wait. */
  fun await(
    answer: CompletableFuture<JsonValue>,
    timeout: VcsTimeout
  ): JsonValue {
    val value = NodeQuery.await(answer, timeout.milliseconds) ?: throw VcsException(failureOf(answer))
    value.member(Field.PROBLEM).stringOrNull()?.let { throw VcsException(it) }
    return value
  }

  fun ask(
    messageType: String,
    timeout: VcsTimeout,
    vararg data: Pair<String, JsonValue>
  ): JsonValue = await(send(messageType, *data), timeout)

  private fun failureOf(answer: CompletableFuture<JsonValue>): String {
    val isFailed = answer.isCompletedExceptionally
    val failure = answer.takeIf { isFailed }?.let { runCatching { it.join() }.exceptionOrNull() }
    val reason = failure?.let(::describeFailure) ?: "the app did not answer in time"
    return "The version control '$provider' could not run: $reason"
  }
}
