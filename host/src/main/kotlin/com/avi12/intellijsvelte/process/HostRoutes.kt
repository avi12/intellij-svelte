package com.avi12.intellijsvelte.process

import com.avi12.intellijsvelte.bridge.bridgeRoutes
import com.avi12.intellijsvelte.capabilities.settle
import com.avi12.intellijsvelte.dev.exchange.DevProblemSource
import com.avi12.intellijsvelte.dev.isDevelopmentRun
import com.avi12.intellijsvelte.ide.ConcurrentCalls
import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeQueue
import com.avi12.intellijsvelte.ide.SessionResources
import com.avi12.intellijsvelte.ide.concurrentHandlers
import com.avi12.intellijsvelte.ide.ideHandlers
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.ui.UiHost
import com.avi12.intellijsvelte.ui.ops.OpParser
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.avi12.intellijsvelte.wire.Reply
import com.avi12.intellijsvelte.wire.RequestFrame
import com.avi12.intellijsvelte.wire.RequestHandler
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.ModalityState
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project

/** Runs [action] on the UI thread, whatever dialog is open, unless the project is closed by then. */
internal fun onUiThread(
  project: Project,
  action: () -> Unit
) = ApplicationManager.getApplication().invokeLater(action, ModalityState.any(), project.disposed)

/** What the host does with the app's requests: the handshake, the commits, the shutdown and every IDE message. */
internal class HostRoutes(
  private val ide: IdeContext,
  private val ui: UiHost,
  private val ideQueue: IdeQueue,
  private val onGreeted: () -> Unit,
  private val onFailure: (String, DevProblemSource) -> Unit,
  private val onShutdown: () -> Unit
) {
  private val calls = ConcurrentCalls(ide.scope)

  init {
    ide.project.service<SessionResources>().onEnd(calls::cancelRunning)
  }

  /** Another app is about to start: ends what the lines of the one before it, read after its end, still started. */
  fun endCalls() = calls.cancelRunning()

  fun table(): Map<String, RequestHandler> =
    ideHandlers(ide).mapValues { ideQueue.route(it.value) } +
      concurrentHandlers(ide).mapValues { calls.route(it.value) } +
      bridgeRoutes(ide, calls) +
      mapOf(
        MessageType.HELLO to RequestHandler(::greet),
        MessageType.CANCEL_REQUEST to calls.cancelRoute(),
        MessageType.COMMIT to RequestHandler(::commit),
        MessageType.SHUTDOWN to
          RequestHandler { _, reply ->
            reply.succeed()
            onShutdown()
          }
      )

  private fun greet(
    request: RequestFrame,
    reply: Reply
  ) {
    val version = request.data.member(Field.VERSION).intOrNull()
    // The app is answered with the host's version either way, so that it can name both in its error
    reply.succeed(jsonObject(Field.VERSION to MessageType.PROTOCOL_VERSION.toJson()))
    val isVersionMismatch = version != MessageType.PROTOCOL_VERSION
    if (isVersionMismatch) {
      onFailure(versionMismatch(version, MessageType.PROTOCOL_VERSION, isDevelopmentRun), DevProblemSource.PROTOCOL)
      return
    }
    onGreeted()
  }

  /** Parsed on the reading thread, applied whole in one task on the UI thread, in the order commits arrived. */
  private fun commit(
    request: RequestFrame,
    reply: Reply
  ) {
    val commit = OpParser.parse(request.data)
    onUiThread(ide.project) {
      reply.settle(runCatching { ui.apply(commit) }.map { JsonNull })
    }
  }
}
