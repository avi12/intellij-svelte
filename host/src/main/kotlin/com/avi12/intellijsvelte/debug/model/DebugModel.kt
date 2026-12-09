package com.avi12.intellijsvelte.debug.model

import com.avi12.intellijsvelte.json.JsonShapeException
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireInt
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field

/** What the user tells a session to do, as the app names it. */
internal enum class DebugCommand(
  val wireName: String
) {
  RESUME("resume"),
  PAUSE("pause"),
  STEP_OVER("stepOver"),
  STEP_INTO("stepInto"),
  STEP_OUT("stepOut"),
  RUN_TO_LINE("runToLine"),
  STOP("stop")
}

/** Where a line of the program's output goes in the console. */
internal enum class OutputCategory(
  val wireName: String
) {
  STDOUT("stdout"),
  STDERR("stderr"),
  CONSOLE("console");

  companion object {
    fun from(name: String): OutputCategory =
      entries.firstOrNull { it.wireName == name }
        ?: throw JsonShapeException("'${Field.CATEGORY}' must be one of ${entries.map { it.wireName }}")
  }
}

internal data class DebugThread(
  val id: Int,
  val name: String
) {
  companion object {
    fun from(value: JsonValue): DebugThread = DebugThread(value.requireInt(Field.ID), value.requireString(Field.NAME))
  }
}

/** One frame; lines and columns count from zero. */
internal data class DebugFrame(
  val id: Int,
  val name: String,
  val path: String?,
  val line: Int,
  val column: Int
) {
  companion object {
    fun from(value: JsonValue): DebugFrame =
      DebugFrame(
        id = value.requireInt(Field.ID),
        name = value.requireString(Field.NAME),
        path = value.member(Field.PATH).stringOrNull(),
        line = value.requireInt(Field.LINE),
        column = value.requireInt(Field.COLUMN)
      )

    fun listFrom(value: JsonValue): List<DebugFrame> = value.member(Field.FRAMES).itemsOrEmpty().map(::from)
  }
}

internal data class DebugStop(
  val reason: String,
  val threadId: Int,
  val threads: List<DebugThread>,
  val frames: List<DebugFrame>
) {
  val isAtBreakpoint: Boolean get() = reason == BREAKPOINT_REASON

  companion object {
    private const val BREAKPOINT_REASON = "breakpoint"

    fun from(value: JsonValue): DebugStop =
      DebugStop(
        reason = value.requireString(Field.REASON),
        threadId = value.requireInt(Field.THREAD_ID),
        threads = value.member(Field.THREADS).itemsOrEmpty().map(DebugThread::from),
        frames = DebugFrame.listFrom(value)
      )
  }
}

internal data class DebugScope(
  val name: String,
  val reference: Int
) {
  companion object {
    fun listFrom(value: JsonValue): List<DebugScope> =
      value.member(Field.SCOPES).itemsOrEmpty().map {
        DebugScope(it.requireString(Field.NAME), it.requireInt(Field.REFERENCE))
      }
  }
}

internal data class DebugVariable(
  val name: String,
  val value: String,
  val type: String?,
  val reference: Int
) {
  val hasParts: Boolean get() = reference > 0

  companion object {
    fun from(value: JsonValue): DebugVariable =
      DebugVariable(
        name = value.requireString(Field.NAME),
        value = value.requireString(Field.VALUE),
        type = value.member(Field.TYPE).stringOrNull(),
        reference = value.requireInt(Field.REFERENCE)
      )

    fun listFrom(value: JsonValue): List<DebugVariable> = value.member(Field.VARIABLES).itemsOrEmpty().map(::from)
  }
}

/** Whether the debugger set a breakpoint on a line. */
internal data class VerifiedLine(
  val line: Int,
  val isVerified: Boolean,
  val message: String?
) {
  companion object {
    fun listFrom(value: JsonValue): List<VerifiedLine> =
      value.member(Field.BREAKPOINTS).itemsOrEmpty().map {
        VerifiedLine(
          line = it.requireInt(Field.LINE),
          isVerified = it.member(Field.IS_VERIFIED).booleanOrNull() ?: false,
          message = it.member(Field.MESSAGE).stringOrNull()
        )
      }
  }
}
