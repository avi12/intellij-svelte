package com.avi12.intellijsvelte.bridge

import com.avi12.intellijsvelte.bridge.call.CallEngine
import com.avi12.intellijsvelte.bridge.call.CallRunner
import com.avi12.intellijsvelte.bridge.call.CallSpec
import com.avi12.intellijsvelte.bridge.call.PlatformThreads
import com.avi12.intellijsvelte.bridge.resolve.ApiPolicy
import com.avi12.intellijsvelte.bridge.resolve.MemberResolver
import com.avi12.intellijsvelte.bridge.resolve.USER_CLASSPATH_PROPERTY
import com.avi12.intellijsvelte.bridge.resolve.UserClassPath
import com.avi12.intellijsvelte.bridge.values.HandleTable
import com.avi12.intellijsvelte.bridge.values.ValueEncoder
import com.avi12.intellijsvelte.dev.DevProperties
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
import com.avi12.intellijsvelte.wire.RequestFrame
import com.avi12.intellijsvelte.wire.RequestHandler
import com.avi12.intellijsvelte.wire.describeFailure
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.service
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import java.nio.file.Path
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
  private val handles = HandleTable()
  private val encoder = ValueEncoder(handles)
  private val jobs = ConcurrentHashMap<Int, Job>()
  private val policy = ApiPolicy(HostSettings.valueOf(ALLOW_INTERNAL_PROPERTY) == "true")
  private val userClasses =
    UserClassPath(BridgeRoutes::class.java.classLoader, DevProperties.valueOf(USER_CLASSPATH_PROPERTY)?.let(Path::of))
  private val resolver = MemberResolver(userClasses::loader)
  private val runner by lazy {
    val engine = CallEngine(handles, resolver, policy, ::root)
    CallRunner(engine, encoder, PlatformThreads(context.project))
  }
  private val subscriptions by lazy {
    Subscriptions(context.project, context.parent, resolver, policy, encoder, context.send).also {
      context.project.service<SessionResources>().onEnd {
        it.unsubscribeAll()
        jobs.values.forEach { job -> job.cancel(null) }
        handles.clear()
      }
    }
  }

  val routes: Map<String, RequestHandler> =
    mapOf(
      MessageType.BRIDGE_CALL to answering { data -> callRequest(listOf(data.member(Field.CALL)), Field.VALUE) },
      MessageType.BRIDGE_BATCH to
        answering { data -> callRequest(data.member(Field.CALLS).itemsOrEmpty(), Field.VALUES) },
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

  private fun answering(work: suspend (JsonValue) -> JsonValue) =
    RequestHandler { request, reply ->
      val callId = request.data.requireInt(Field.CALL_ID)
      val job = context.scope.launch(start = CoroutineStart.LAZY) { settle(request, reply, callId) { work(it) } }
      jobs[callId] = job
      job.start()
    }

  private suspend fun callRequest(
    calls: List<JsonValue>,
    answerKey: String
  ): JsonValue {
    val answers = runner.run(calls.map(CallSpec::parse))
    val answer =
      when (answerKey) {
        Field.VALUE -> answers.single()
        else -> JsonArray(answers)
      }
    return jsonObject(answerKey to answer)
  }

  private suspend fun settle(
    request: RequestFrame,
    reply: Reply,
    callId: Int,
    work: suspend (JsonValue) -> JsonValue
  ) {
    val outcome = runCatching { work(request.data) }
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
