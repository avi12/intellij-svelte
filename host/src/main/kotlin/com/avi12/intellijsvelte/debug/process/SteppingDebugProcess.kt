package com.avi12.intellijsvelte.debug.process

import com.avi12.intellijsvelte.debug.model.DebugCommand
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.intellij.openapi.util.io.FileUtil
import com.intellij.xdebugger.XDebugProcess
import com.intellij.xdebugger.XDebugSession
import com.intellij.xdebugger.XSourcePosition
import com.intellij.xdebugger.frame.XSuspendContext

/** The stepping buttons of a debug session, each a command of [DebugCommand]. */
internal abstract class SteppingDebugProcess(
  session: XDebugSession
) : XDebugProcess(session) {
  /** Tells the adapter, for the thread [context] shows, or else the one that last stopped. */
  protected abstract fun control(
    command: DebugCommand,
    context: XSuspendContext?,
    fields: Map<String, JsonValue> = emptyMap()
  )

  override fun resume(context: XSuspendContext?) = control(DebugCommand.RESUME, context)

  override fun startPausing() = control(DebugCommand.PAUSE, null)

  override fun startStepOver(context: XSuspendContext?) = control(DebugCommand.STEP_OVER, context)

  override fun startStepInto(context: XSuspendContext?) = control(DebugCommand.STEP_INTO, context)

  override fun startStepOut(context: XSuspendContext?) = control(DebugCommand.STEP_OUT, context)

  override fun runToPosition(
    position: XSourcePosition,
    context: XSuspendContext?
  ) = control(
    DebugCommand.RUN_TO_LINE,
    context,
    mapOf(
      Field.PATH to FileUtil.toSystemDependentName(position.file.path).toJson(),
      Field.LINE to position.line.toJson()
    )
  )
}
