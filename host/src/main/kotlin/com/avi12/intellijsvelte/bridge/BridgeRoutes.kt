package com.avi12.intellijsvelte.bridge

import com.avi12.intellijsvelte.bridge.call.CallEngine
import com.avi12.intellijsvelte.bridge.call.CallRunner
import com.avi12.intellijsvelte.bridge.call.CallSpec
import com.avi12.intellijsvelte.bridge.call.NestedBridgeCall
import com.avi12.intellijsvelte.bridge.call.PlatformThreads
import com.avi12.intellijsvelte.bridge.callbacks.Callbacks
import com.avi12.intellijsvelte.bridge.callbacks.callbackAsk
import com.avi12.intellijsvelte.bridge.resolve.ApiPolicy
import com.avi12.intellijsvelte.bridge.resolve.MemberResolver
import com.avi12.intellijsvelte.bridge.session.BridgeSession
import com.avi12.intellijsvelte.bridge.values.CallHandles
import com.avi12.intellijsvelte.bridge.values.ValueEncoder
import com.avi12.intellijsvelte.capabilities.settle
import com.avi12.intellijsvelte.dev.register.userClasses
import com.avi12.intellijsvelte.ide.ConcurrentCalls
import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.SessionResources
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireInt
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.avi12.intellijsvelte.wire.RequestHandler
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.service

/** The `bridge: { allowInternal }` of the config, as the build wrote it into the host's properties. */
internal const val ALLOW_INTERNAL_PROPERTY = "bridge.allowInternal"

/**
 * The bridge's messages. They are routed outside the IDE queue, among the [calls] the app can give up: a call may wait
 * for the UI thread, a lock or the disk. They therefore run concurrently; ordering is the app's to ask for, by
 * awaiting a call or putting the calls in one batch.
 */
internal fun bridgeRoutes(
  context: IdeContext,
  calls: ConcurrentCalls
): Map<String, RequestHandler> = BridgeRoutes(calls, context.state.keep { BridgeParts(context) }).table()

/** What the bridge's calls share: the objects the app holds, its callbacks and what it subscribed to. */
private class BridgeParts(
  private val context: IdeContext
) {
  val session = context.project.service<BridgeSession>()
  val handles = session.handles
  private val encoder = ValueEncoder(handles)
  private val policy = ApiPolicy(HostSettings.valueOf(ALLOW_INTERNAL_PROPERTY) == "true")
  private val resolver = MemberResolver(userClasses::loader)
  private val callbacks by lazy {
    Callbacks(resolver::classNamed, policy, encoder, callbackAsk(context.project, session)).also {
      context.project.service<SessionResources>().onEnd(it::clear)
    }
  }
  val threads by lazy { PlatformThreads(context.project) }
  val engine by lazy { CallEngine(handles, resolver, policy, callbacks, ::root) }
  val subscriptions by lazy {
    Subscriptions(context.project, context.parent, resolver, policy, encoder, context.send).also {
      context.project.service<SessionResources>().onEnd(it::unsubscribeAll)
    }
  }

  private fun root(name: String): Any? =
    when (name) {
      "project" -> context.project
      "application" -> ApplicationManager.getApplication()
      else -> null
    }
}

private class BridgeRoutes(
  private val calls: ConcurrentCalls,
  private val parts: BridgeParts
) {
  fun table(): Map<String, RequestHandler> =
    mapOf(
      MessageType.BRIDGE_CALL to calling(Field.VALUE) { data -> listOf(data.member(Field.CALL)) },
      MessageType.BRIDGE_BATCH to calling(Field.VALUES) { data -> data.member(Field.CALLS).itemsOrEmpty() },
      MessageType.BRIDGE_RELEASE to immediate { data -> parts.handles.release(data.member(Field.HANDLES).intItems()) },
      MessageType.BRIDGE_SUBSCRIBE to immediate(::subscribe),
      MessageType.BRIDGE_UNSUBSCRIBE to
        immediate { data -> parts.subscriptions.unsubscribe(data.requireInt(Field.SUBSCRIPTION_ID)) }
    )

  private fun subscribe(data: JsonValue) {
    val scope = data.requireString(Field.SCOPE).let { name -> TopicScope.entries.first { it.wireName == name } }
    parts.subscriptions.subscribe(
      data.requireInt(Field.SUBSCRIPTION_ID),
      TopicRef(
        data.requireString(Field.TOPIC_CLASS),
        data.requireString(Field.TOPIC_FIELD),
        data.requireString(Field.LISTENER_CLASS),
        scope
      )
    )
  }

  private fun JsonValue.intItems() = itemsOrEmpty().mapNotNull { it.intOrNull() }

  private fun immediate(action: (JsonValue) -> Unit) =
    RequestHandler { request, reply -> reply.settle(runCatching { action(request.data) }.map { JsonNull }) }

  private fun calling(
    answerKey: String,
    callsOf: (JsonValue) -> List<JsonValue>
  ) = RequestHandler { request, reply ->
    val specs = { callsOf(request.data).map(CallSpec::parse) }
    val made = CallHandles(parts.handles)
    val runner = CallRunner(parts.engine, ValueEncoder(made), parts.threads)

    // The app never hears of the objects of a call that failed, so it could not let go of them
    fun answerOf(outcome: Result<List<JsonValue>>): Result<JsonValue> =
      outcome.map { answerOf(answerKey, it) }.onFailure { made.release() }

    val call =
      calls.prepare(request, reply, onUnheard = made::release) {
        answerOf(runCatching { runner.run(specs()) }).getOrThrow()
      }
    val nested =
      NestedBridgeCall(
        specs = {
          check(!call.isCancelled) { "The app gave the call up" }
          specs()
        },
        runner = runner,
        threads = parts.threads,
        settle = {
          val isHeard = reply.settle(answerOf(it))
          if (!isHeard) {
            made.release()
          }
          // Its work ran on the waiting thread instead
          call.cancel(null)
        },
        dispatch = { call.start() }
      )
    val invocationId = request.data.member(Field.INVOCATION_ID).intOrNull()
    val isTaken = invocationId != null && parts.session.invocations.offer(invocationId, nested)
    if (!isTaken) {
      call.start()
    }
  }

  private fun answerOf(
    answerKey: String,
    answers: List<JsonValue>
  ): JsonValue {
    val answer =
      when (answerKey) {
        Field.VALUE -> answers.single()
        else -> JsonArray(answers)
      }
    return jsonObject(answerKey to answer)
  }
}
