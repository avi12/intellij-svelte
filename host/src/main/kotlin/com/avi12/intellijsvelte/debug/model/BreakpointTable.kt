package com.avi12.intellijsvelte.debug.model

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field

/** One breakpoint as the adapter is told of it. */
internal data class SourceBreakpoint(
  val line: Int,
  val condition: String? = null,
  val logMessage: String? = null
) {
  fun toJson(): JsonValue {
    val members = linkedMapOf(Field.LINE to line.toJson())
    condition?.let { members[Field.CONDITION] = JsonString(it) }
    logMessage?.let { members[Field.LOG_MESSAGE] = JsonString(it) }
    return JsonObject(members)
  }
}

private class Placed<Breakpoint>(
  val source: SourceBreakpoint,
  val breakpoint: Breakpoint
)

private class FileBreakpoints<Breakpoint>(
  val path: String
) {
  val lines = sortedMapOf<Int, Placed<Breakpoint>>()
}

/**
 * The breakpoints of one session by file and line. A file is found whatever separators and letter case the adapter
 * writes its path with.
 */
internal class BreakpointTable<Breakpoint : Any> {
  private val files = LinkedHashMap<String, FileBreakpoints<Breakpoint>>()

  @Synchronized
  fun add(
    path: String,
    source: SourceBreakpoint,
    breakpoint: Breakpoint
  ) {
    files.getOrPut(keyOf(path)) { FileBreakpoints(path) }.lines[source.line] = Placed(source, breakpoint)
  }

  @Synchronized
  fun remove(
    path: String,
    line: Int
  ) {
    files[keyOf(path)]?.lines?.remove(line)
  }

  @Synchronized
  fun at(
    path: String,
    line: Int
  ): Breakpoint? = files[keyOf(path)]?.lines?.get(line)?.breakpoint

  /** One file's breakpoints; a file with none left is sent as an empty list, which clears it in the adapter. */
  @Synchronized
  fun listOf(path: String): JsonValue =
    JsonArray(
      files[keyOf(path)]
        ?.lines
        ?.values
        ?.map { it.source.toJson() }
        .orEmpty()
    )

  /** Every file with its breakpoints, as `startDebugSession` carries them. */
  @Synchronized
  fun toJson(): JsonValue =
    JsonArray(
      files.values.map { file ->
        jsonObject(Field.PATH to file.path.toJson(), Field.BREAKPOINTS to listOf(file.path))
      }
    )

  private fun keyOf(path: String): String = path.replace('\\', '/').lowercase()
}
