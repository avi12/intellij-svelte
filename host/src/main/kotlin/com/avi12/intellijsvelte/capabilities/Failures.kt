package com.avi12.intellijsvelte.capabilities

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.wire.Capability
import com.avi12.intellijsvelte.wire.Failure
import com.avi12.intellijsvelte.wire.Reply
import com.avi12.intellijsvelte.wire.describeFailure
import com.intellij.openapi.project.IndexNotReadyException

/** Deeper than any real chain of causes, and an end to one that leads back to itself. */
private const val CAUSES_READ = 32

/** The one table of the platform's own exceptions that mean a capability is missing. */
private fun lackOf(thrown: Throwable): CapabilityUnavailableException? =
  when (thrown) {
    is CapabilityUnavailableException -> thrown
    is IndexNotReadyException -> CapabilityUnavailableException(Capability.INDEX, NO_INDEX, thrown)
    else -> null
  }

/** What the project lacked for [thrown] to happen, also when something wrapped it; null when that is not why. */
internal fun lackIn(thrown: Throwable): CapabilityUnavailableException? =
  generateSequence(thrown) { it.cause }.take(CAUSES_READ).firstNotNullOfOrNull(::lackOf)

/**
 * What a reply says about [thrown], whichever way the request went: the queue, a call beside it, the bridge, a
 * commit.
 */
internal fun failureOf(thrown: Throwable): Failure {
  val lack = lackIn(thrown) ?: return Failure(describeFailure(thrown))
  // What wraps the platform's exception names the call that failed; the bare one only advises authors of Java plugins
  val isBare = lack.cause === thrown
  val told =
    if (isBare) {
      lack
    } else {
      thrown
    }
  return Failure(describeFailure(told), lack.capability)
}

/** A failure the app answered with, as this side throws it: [failureOf] the other way round. */
internal fun Failure.toException(): IllegalStateException =
  missing?.let { CapabilityUnavailableException(it, reason) } ?: IllegalStateException(reason)

/** Answers with what came of the request: its value, or why it has none. False when it had its answer before. */
internal fun Reply.settle(outcome: Result<JsonValue>): Boolean = outcome.fold(::succeed) { fail(failureOf(it)) }
