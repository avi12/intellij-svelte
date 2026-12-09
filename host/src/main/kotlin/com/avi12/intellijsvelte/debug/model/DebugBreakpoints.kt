package com.avi12.intellijsvelte.debug.model

import com.avi12.intellijsvelte.debug.HostBreakpointType
import com.avi12.intellijsvelte.debug.process.DebugChannel
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.util.io.FileUtil
import com.intellij.xdebugger.XDebugSession
import com.intellij.xdebugger.breakpoints.SuspendPolicy
import com.intellij.xdebugger.breakpoints.XBreakpointHandler
import com.intellij.xdebugger.breakpoints.XBreakpointProperties
import com.intellij.xdebugger.breakpoints.XBreakpointType
import com.intellij.xdebugger.breakpoints.XLineBreakpoint

internal typealias LineBreakpoint = XLineBreakpoint<XBreakpointProperties<*>>

/** The user's breakpoints of one session: kept, told to the adapter as they change, and marked as it answers. */
internal class DebugBreakpoints(
  private val session: XDebugSession,
  private val channel: DebugChannel
) {
  private val table = BreakpointTable<LineBreakpoint>()

  @Volatile private var isStarted = false

  /** What the IDE registers the breakpoints of [type]'s run configurations through. */
  fun handlers(type: String): Array<XBreakpointHandler<*>> {
    val breakpointType =
      XBreakpointType.EXTENSION_POINT_NAME.extensionList
        .filterIsInstance<HostBreakpointType>()
        .firstOrNull { it.type == type } ?: return emptyArray()
    return arrayOf(
      object : XBreakpointHandler<LineBreakpoint>(breakpointType.javaClass) {
        override fun registerBreakpoint(breakpoint: LineBreakpoint) = register(breakpoint)

        override fun unregisterBreakpoint(
          breakpoint: LineBreakpoint,
          temporary: Boolean
        ) = unregister(breakpoint)
      }
    )
  }

  /** Every breakpoint so far, for the request that starts the session; later changes are sent as they happen. */
  fun startingWith(): JsonValue {
    isStarted = true
    return table.toJson()
  }

  fun at(
    path: String,
    line: Int
  ): LineBreakpoint? = table.at(path, line)

  fun verify(
    path: String,
    lines: List<VerifiedLine>
  ) {
    lines.forEach { verified ->
      val breakpoint = table.at(path, verified.line) ?: return@forEach
      if (verified.isVerified) {
        session.setBreakpointVerified(breakpoint)
      } else {
        session.setBreakpointInvalid(breakpoint, verified.message)
      }
    }
  }

  private fun register(breakpoint: LineBreakpoint) {
    val path = pathOf(breakpoint) ?: return
    val isOnlyLogging = breakpoint.suspendPolicy == SuspendPolicy.NONE
    val source =
      SourceBreakpoint(
        line = breakpoint.line,
        condition = breakpoint.conditionExpression?.expression,
        logMessage =
          breakpoint.logExpressionObject
            ?.expression
            ?.takeIf { isOnlyLogging }
            ?.let { "{$it}" }
      )
    table.add(path, source, breakpoint)
    send(path)
  }

  private fun unregister(breakpoint: LineBreakpoint) {
    val path = pathOf(breakpoint) ?: return
    table.remove(path, breakpoint.line)
    send(path)
  }

  private fun pathOf(breakpoint: LineBreakpoint): String? =
    breakpoint.sourcePosition?.file?.let { FileUtil.toSystemDependentName(it.path) }

  private fun send(path: String) {
    if (!isStarted) {
      return
    }
    channel
      .ask(
        MessageType.SET_DEBUG_BREAKPOINTS,
        mapOf(Field.PATH to path.toJson(), Field.BREAKPOINTS to table.listOf(path))
      ).thenAccept { verify(path, VerifiedLine.listFrom(it)) }
  }
}
