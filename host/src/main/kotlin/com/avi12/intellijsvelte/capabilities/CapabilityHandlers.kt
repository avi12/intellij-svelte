package com.avi12.intellijsvelte.capabilities

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.components.service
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

/** Tells the app of each change after this call. One coroutine sends them all, so they leave in their order. */
private fun reportChanges(
  context: IdeContext,
  capabilities: ProjectCapabilities,
  capability: String
) {
  val first = capabilities.current(capability)
  context.scope.launch {
    capabilities.states(capability).dropWhile { it == first }.collect {
      // The handlers are made while the host still is, and asking for the service waits until it can send
      context.project.service<HostService>().send(MessageType.CAPABILITY_CHANGED, payloadOf(capability, it))
    }
  }
}

/** Whether the project has a capability, for the app to ask; from here on the app also hears when that changes. */
internal fun capabilityHandlers(context: IdeContext): Map<String, IdeHandler> {
  val capabilities = context.project.service<ProjectCapabilities>()
  capabilities.changing.forEach { reportChanges(context, capabilities, it) }
  return mapOf(
    MessageType.READ_CAPABILITY to { data ->
      val capability = data.requireString(Field.CAPABILITY)
      payloadOf(capability, capabilities.current(capability))
    }
  )
}
