package com.avi12.intellijsvelte.debug.process

import com.avi12.intellijsvelte.debug.model.DebugBreakpoints
import com.avi12.intellijsvelte.debug.model.DebugCommand
import com.avi12.intellijsvelte.debug.model.DebugStop
import com.avi12.intellijsvelte.debug.model.HostEditorsProvider
import com.avi12.intellijsvelte.debug.model.HostExecutionStack
import com.avi12.intellijsvelte.debug.model.HostSuspendContext
import com.avi12.intellijsvelte.debug.model.OutputCategory
import com.avi12.intellijsvelte.debug.model.VerifiedLine
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.run.HostRunConfiguration
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.avi12.intellijsvelte.wire.describeFailure
import com.intellij.execution.process.ProcessHandler
import com.intellij.openapi.components.service
import com.intellij.xdebugger.XDebugSession
import com.intellij.xdebugger.breakpoints.XBreakpointHandler
import com.intellij.xdebugger.evaluation.XDebuggerEditorsProvider
import com.intellij.xdebugger.frame.XSuspendContext
import java.util.concurrent.TimeUnit

// The adapter may build or start a large program before it answers
private const val START_TIMEOUT_SECONDS = 120L
private const val FAILED_EXIT_CODE = 1

/**
 * One debug session of the IDE: what the user does goes to the app, what the program does comes back from it. A child
 * session (an adapter's `startDebugging`) carries the token the app asked for it with, and its parent's configuration.
 */
internal class HostDebugProcess(
  session: XDebugSession,
  val configuration: HostRunConfiguration,
  private val childToken: String? = null
) : SteppingDebugProcess(session) {
  private val project = session.project
  private val sessions = project.service<DebugSessions>()
  private val channel = DebugChannel(project, sessions.nextId())
  private val breakpoints = DebugBreakpoints(session, channel)
  private var stoppedThread: Int? = null

  /** The program's console. */
  val console = DebugProcessHandler { control(DebugCommand.STOP, null) }

  override fun getEditorsProvider(): XDebuggerEditorsProvider = HostEditorsProvider()

  override fun doGetProcessHandler(): ProcessHandler = console

  override fun getBreakpointHandlers(): Array<XBreakpointHandler<*>> = breakpoints.handlers(configuration.type)

  override fun sessionInitialized() {
    sessions.add(channel.sessionId, this)
    val fields =
      mapOf(
        Field.TYPE to configuration.type.toJson(),
        Field.OPTIONS to JsonReader(configuration.storedOptions).readDocument(),
        Field.PROJECT_PATH to project.basePath.toJson(),
        Field.BREAKPOINTS to breakpoints.startingWith()
      ) + listOfNotNull(childToken?.let { Field.CHILD_TOKEN to it.toJson() })
    channel
      .ask(MessageType.START_DEBUG_SESSION, fields)
      .orTimeout(START_TIMEOUT_SECONDS, TimeUnit.SECONDS)
      .whenComplete { answer, failure ->
        val hasStarted = failure == null
        if (hasStarted) {
          channel.canSetVariables = answer.member(Field.CAN_SET_VARIABLES).booleanOrNull() == true
          answer.member(Field.FILES).itemsOrEmpty().forEach { file ->
            breakpoints.verify(file.requireString(Field.PATH), VerifiedLine.listFrom(file))
          }
        } else {
          console.print("${describeFailure(failure.cause ?: failure)}\n", OutputCategory.STDERR)
          ended(FAILED_EXIT_CODE)
        }
      }
  }

  override fun stop() {
    control(DebugCommand.STOP, null)
    ended(0)
  }

  override fun control(
    command: DebugCommand,
    context: XSuspendContext?,
    fields: Map<String, JsonValue>
  ) {
    val stack = context?.activeExecutionStack as? HostExecutionStack
    val threadId = stack?.threadId ?: stoppedThread
    val target =
      mapOf(
        Field.COMMAND to command.wireName.toJson(),
        Field.THREAD_ID to (threadId?.toJson() ?: JsonNull)
      )
    channel.ask(MessageType.CONTROL_DEBUG_SESSION, target + fields).whenComplete { _, failure ->
      val reason = failure?.let { describeFailure(it.cause ?: it) } ?: return@whenComplete
      console.print("$reason\n", OutputCategory.STDERR)
    }
  }

  fun stopped(stop: DebugStop) {
    stoppedThread = stop.threadId
    val context = HostSuspendContext(channel, stop)
    val top = stop.frames.firstOrNull()
    val hit = top?.path?.takeIf { stop.isAtBreakpoint }?.let { breakpoints.at(it, top.line) }
    val isPlainStop = hit == null
    if (isPlainStop) {
      session.positionReached(context)
      return
    }
    // A breakpoint that only logs says so itself, and the program goes on
    val isSuspending = session.breakpointReached(hit, null, context)
    if (!isSuspending) {
      control(DebugCommand.RESUME, null)
    }
  }

  fun ended(exitCode: Int) {
    sessions.remove(channel.sessionId)
    console.finish(exitCode)
  }
}
