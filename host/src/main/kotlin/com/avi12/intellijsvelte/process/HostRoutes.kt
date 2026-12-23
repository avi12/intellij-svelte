package com.avi12.intellijsvelte.process

import com.avi12.intellijsvelte.bridge.bridgeRoutes
import com.avi12.intellijsvelte.capabilities.settle
import com.avi12.intellijsvelte.dev.exchange.DevProblemSource
import com.avi12.intellijsvelte.dev.isDevelopmentRun
import com.avi12.intellijsvelte.ide.ConcurrentCalls
import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeQueue
import com.avi12.intellijsvelte.ide.concurrentHandlers
import com.avi12.intellijsvelte.ide.ideHandlers
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.split.SplitRouting
import com.avi12.intellijsvelte.ui.UiHost
import com.avi12.intellijsvelte.ui.ops.OpParser
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.avi12.intellijsvelte.wire.Reply
import com.avi12.intellijsvelte.wire.RequestFrame
import com.avi12.intellijsvelte.wire.RequestHandler
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.ModalityState
import com.intellij.openapi.project.Project

/** Runs [action] on the UI thread, whatever dialog is open, unless the project is closed by then. */
internal fun onUiThread(
  project: Project,
  action: () -> Unit
) = ApplicationManager.getApplication().invokeLater(action, ModalityState.any(), project.disposed)

/** What the app tells its host of itself. */
internal interface AppEvents {
  fun greeted()

  fun failed(
    reason: String,
    source: DevProblemSource
  )

  /** The app on the other side of a split plugin started again, with nothing of what the one before it drew. */
  fun restarted()

  fun leaves()
}

/**
 * What the host does with the app's requests: the handshake, the commits, the shutdown and every IDE message. All it
 * holds is in [ide]'s state and [calls], so it can be made again while they go on.
 */
internal class HostRoutes(
  private val ide: IdeContext,
  private val ui: UiHost,
  private val calls: ConcurrentCalls,
  private val events: AppEvents
) {
  private val ideQueue = ide.state.keep { IdeQueue(ide.scope) }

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
            events.leaves()
          },
        SplitRouting.APP_RESTARTED to RequestHandler { _, _ -> events.restarted() }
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
      events.failed(versionMismatch(version, MessageType.PROTOCOL_VERSION, isDevelopmentRun), DevProblemSource.PROTOCOL)
      return
    }
    events.greeted()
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
