package com.avi12.intellijsvelte.capabilities

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.providers.ProviderChanges
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.split.SplitSide
import com.avi12.intellijsvelte.split.splitSide
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.components.service
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.dropWhile
import kotlinx.coroutines.launch
import kotlin.time.Duration
import kotlin.time.Duration.Companion.milliseconds

/** How long a request may wait for a capability: the app names every limit, and null is its word for none. */
internal fun waitLimitOf(data: JsonValue): Duration =
  data.member(Field.TIMEOUT_MS).doubleOrNull()?.milliseconds ?: Duration.INFINITE

/** [state] of the capability named [capability], as an answer and a report carry it. */
internal fun payloadOf(
  capability: String,
  state: CapabilityState
): JsonValue =
  jsonObject(
    Field.CAPABILITY to capability.toJson(),
    Field.IS_AVAILABLE to state.isAvailable.toJson(),
    Field.REVISION to state.revision.toJson()
  )

/**
 * Tells [onChange] of each change after this call, except on a frontend of remote development. The backend has the
 * project and answers for what comes and goes with it, and a second host would count the changes in a sequence of its
 * own, which the app cannot compare. One coroutine tells of all the changes of a capability, so they keep their order.
 */
internal fun followChanges(
  scope: CoroutineScope,
  side: SplitSide,
  states: Map<String, StateFlow<CapabilityState>>,
  onChange: (capability: String, state: CapabilityState) -> Unit
) {
  val isFrontend = side == SplitSide.FRONTEND
  if (isFrontend) {
    return
  }
  for ((capability, changing) in states) {
    val first = changing.value
    scope.launch { changing.dropWhile { it == first }.collect { onChange(capability, it) } }
  }
}

/**
 * Whether the project has a capability, for the app to ask. From here on the app also hears when that changes, and
 * what its providers answered without one that came is asked for again.
 */
internal fun capabilityHandlers(context: IdeContext): Map<String, IdeHandler> {
  val project = context.project
  val capabilities = project.service<ProjectCapabilities>()
  context.state.once("capabilities") {
    followChanges(context.scope, splitSide(), capabilities.changingStates()) { capability, state ->
      // The handlers are made while the host still is, and asking for the service waits until it can send
      project.service<HostService>().send(MessageType.CAPABILITY_CHANGED, payloadOf(capability, state))
      if (state.isAvailable) {
        project.service<ProviderChanges>().changed()
      }
    }
  }
  return mapOf(
    MessageType.READ_CAPABILITY to { data ->
      val capability = data.requireString(Field.CAPABILITY)
      payloadOf(capability, capabilities.current(capability))
    }
  )
}
