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
import com.avi12.intellijsvelte.bridge.values.ValueEncoder
import com.avi12.intellijsvelte.dev.register.userClasses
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
import com.avi12.intellijsvelte.wire.Reply
import com.avi12.intellijsvelte.wire.RequestHandler
import com.avi12.intellijsvelte.wire.describeFailure
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.service
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import java.util.concurrent.ConcurrentHashMap

/** The `bridge: { allowInternal }` of the config, as the build wrote it into the host's properties. */
internal const val ALLOW_INTERNAL_PROPERTY = "bridge.allowInternal"

/**
 * The bridge's messages. They are routed outside the IDE queue: a call may wait for the UI thread, a lock or the
 * disk, and a cancel has to get past it. Calls therefore run concurrently; ordering is the app's to ask for, by
 * awaiting a call or putting the calls in one batch.
 */
internal fun bridgeRoutes(context: IdeContext): Map<String, RequestHandler> = BridgeRoutes(context).routes

private class BridgeRoutes(
  private val context: IdeContext
) {
  private val session = context.project.service<BridgeSession>()
  private val handles = session.handles
  private val encoder = ValueEncoder(handles)
  private val jobs = ConcurrentHashMap<Int, Job>()
  private val policy = ApiPolicy(HostSettings.valueOf(ALLOW_INTERNAL_PROPERTY) == "true")
  private val resolver = MemberResolver(userClasses::loader)
  private val callbacks by lazy {
    Callbacks(resolver::classNamed, policy, encoder, callbackAsk(context.project, session)).also {
      context.project.service<SessionResources>().onEnd(it::clear)
    }
  }
  private val threads by lazy { PlatformThreads(context.project) }
  private val runner by lazy {
    val engine = CallEngine(handles, resolver, policy, callbacks, ::root)
    CallRunner(engine, encoder, threads)
  }
  private val subscriptions by lazy {
    Subscriptions(context.project, context.parent, resolver, policy, encoder, context.send).also {
      context.project.service<SessionResources>().onEnd {
        it.unsubscribeAll()
        jobs.values.forEach { job -> job.cancel(null) }
      }
    }
  }

  val routes: Map<String, RequestHandler> =
    mapOf(
      MessageType.BRIDGE_CALL to calling(Field.VALUE) { data -> listOf(data.member(Field.CALL)) },
      MessageType.BRIDGE_BATCH to calling(Field.VALUES) { data -> data.member(Field.CALLS).itemsOrEmpty() },
      MessageType.BRIDGE_CANCEL to immediate { data -> jobs[data.requireInt(Field.CALL_ID)]?.cancel(null) },
      MessageType.BRIDGE_RELEASE to immediate { data -> handles.release(data.member(Field.HANDLES).intItems()) },
      MessageType.BRIDGE_SUBSCRIBE to immediate(::subscribe),
      MessageType.BRIDGE_UNSUBSCRIBE to
        immediate { data -> subscriptions.unsubscribe(data.requireInt(Field.SUBSCRIPTION_ID)) }
    )

  private fun root(name: String): Any? =
    when (name) {
      "project" -> context.project
      "application" -> ApplicationManager.getApplication()
      else -> null
    }

  private fun subscribe(data: JsonValue) {
    val scope = data.requireString(Field.SCOPE).let { name -> TopicScope.entries.first { it.wireName == name } }
    subscriptions.subscribe(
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
    RequestHandler { request, reply ->
      runCatching { action(request.data) }
        .onSuccess { reply.succeed(JsonNull) }
        .onFailure { reply.fail(describeFailure(it)) }
    }

  private fun calling(
    answerKey: String,
    callsOf: (JsonValue) -> List<JsonValue>
  ) = RequestHandler { request, reply ->
    val callId = request.data.requireInt(Field.CALL_ID)
    val specs = { callsOf(request.data).map(CallSpec::parse) }
    val dispatch = {
      val work: suspend () -> JsonValue = { answerOf(answerKey, runner.run(specs())) }
      val job = context.scope.launch(start = CoroutineStart.LAZY) { settle(reply, callId, work) }
      jobs[callId] = job
      job.start()
      Unit
    }
    val settleHere = { outcome: Result<List<JsonValue>> ->
      outcome
        .onSuccess { reply.succeed(answerOf(answerKey, it)) }
        .onFailure { reply.fail(describeFailure(it)) }
      Unit
    }
    val nested = NestedBridgeCall(specs, runner, threads, settleHere, dispatch)
    val invocationId = request.data.member(Field.INVOCATION_ID).intOrNull()
    val isTaken = invocationId != null && session.invocations.offer(invocationId, nested)
    if (!isTaken) {
      dispatch()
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

  private suspend fun settle(
    reply: Reply,
    callId: Int,
    work: suspend () -> JsonValue
  ) {
    val outcome = runCatching { work() }
    jobs.remove(callId)
    val failure = outcome.exceptionOrNull()
    outcome.onSuccess { reply.succeed(it) }
    if (failure is CancellationException) {
      reply.fail("the call was cancelled")
      throw failure
    }
    failure?.let { reply.fail(describeFailure(it)) }
  }
}
