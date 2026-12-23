package com.avi12.intellijsvelte.bridge

import com.avi12.intellijsvelte.bridge.session.BridgeSession
import com.avi12.intellijsvelte.ide.ConcurrentCalls
import com.avi12.intellijsvelte.ide.HandlerState
import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.SessionResources
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.avi12.intellijsvelte.wire.Reply
import com.avi12.intellijsvelte.wire.RequestFrame
import com.avi12.intellijsvelte.wire.RequestHandler
import com.avi12.intellijsvelte.wire.ResponseFrame
import com.intellij.openapi.project.Project
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import java.lang.reflect.Proxy
import java.util.concurrent.CompletableFuture
import java.util.concurrent.TimeUnit

private const val PATIENCE_SECONDS = 20L
private const val POLL_MS = 5L

/** A project that only has the services the bridge asks for. */
private fun bridgeProject(): Project {
  val services = mutableMapOf<Any?, Any>(SessionResources::class.java to SessionResources())
  val type = Project::class.java
  val proxy =
    Proxy.newProxyInstance(type.classLoader, arrayOf(type)) { _, method, arguments ->
      when (method.name) {
        "getService" -> services[arguments.first()]
        else -> null
      }
    }
  val project = type.cast(proxy)
  services[BridgeSession::class.java] = BridgeSession(project)
  return project
}

private fun newObject(className: String): JsonValue =
  jsonObject(Field.KIND to "new".toJson(), Field.CLASS to className.toJson())

/** A call that ends only when its thread is interrupted. */
private val endless =
  jsonObject(
    Field.KIND to "static".toJson(),
    Field.CLASS to "java.lang.Thread".toJson(),
    Field.MEMBER to "sleep".toJson(),
    Field.DESCRIPTOR to "(J)V".toJson(),
    Field.ARGS to JsonArray(listOf(Int.MAX_VALUE.toJson()))
  )

private val builder = newObject("java.lang.StringBuilder")

class BridgeRoutesTest {
  private val project = bridgeProject()
  private val session = project.getService(BridgeSession::class.java)
  private val scope = scopeOn()
  private val calls = ConcurrentCalls(scope)
  private val routes = bridgeRoutes(IdeContext(project, { _, _ -> }, scope, {}, HandlerState()), calls)

  private fun scopeOn(dispatcher: CoroutineDispatcher = Dispatchers.Default) = CoroutineScope(Job() + dispatcher)

  private fun RequestHandler.ask(
    id: Int,
    data: JsonValue
  ): CompletableFuture<ResponseFrame> {
    val answer = CompletableFuture<ResponseFrame>()
    handle(RequestFrame(id, "ask", data), Reply(id) { answer.complete(it as ResponseFrame) })
    return answer
  }

  private fun batch(
    id: Int,
    vararg calls: JsonValue
  ) = routes.getValue(MessageType.BRIDGE_BATCH).ask(id, jsonObject(Field.CALLS to JsonArray(calls.toList())))

  private fun giveUp(requestId: Int) =
    calls.cancelRoute().ask(id = 0, jsonObject(Field.REQUEST_ID to requestId.toJson()))

  private fun CompletableFuture<ResponseFrame>.soon(): ResponseFrame = get(PATIENCE_SECONDS, TimeUnit.SECONDS)

  private fun awaitHandles(count: Int) {
    val deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(PATIENCE_SECONDS)

    fun isReached() = session.handles.size == count

    while (!isReached()) {
      check(System.nanoTime() < deadline) { "The bridge holds ${session.handles.size} objects, not $count" }
      Thread.sleep(POLL_MS)
    }
  }

  @Test
  fun `a call that is given up ends its work and lets go of the objects it made`() {
    val answer = batch(id = 1, builder, endless)
    // The object of the first call is there while the second one waits
    awaitHandles(count = 1)
    assertNull(giveUp(requestId = 1).soon().failure)
    assertNotNull(answer.soon().failure)
    awaitHandles(count = 0)
  }

  @Test
  fun `a batch that fails halfway lets go of the objects it made, and one that ends leaves them to the app`() {
    assertNotNull(batch(id = 1, builder, newObject("no.such.Class")).soon().failure)
    assertEquals(0, session.handles.size)
    assertNull(batch(id = 2, builder, builder).soon().failure)
    assertEquals(2, session.handles.size)
  }

  @Test
  fun `a call handed to a waiting thread, and given up before its turn, is not made`() {
    val invocation = session.invocations.open()
    val data = jsonObject(Field.CALL to endless, Field.INVOCATION_ID to invocation.id.toJson())
    val answer = routes.getValue(MessageType.BRIDGE_CALL).ask(id = 1, data)
    giveUp(requestId = 1)
    assertNotNull(answer.soon().failure)
    // The thread stops waiting and runs what it was handed: made here, the call would sleep for weeks
    assertNull(invocation.await(CompletableFuture<String>(), timeoutMs = 1) {})
  }
}
