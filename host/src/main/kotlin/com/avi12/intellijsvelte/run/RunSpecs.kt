package com.avi12.intellijsvelte.run

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonShapeException
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.run.tests.TestSpec
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.TestField

/** The key of `intellij-svelte.properties` the run configuration types are under. */
internal const val RUN_CONFIGURATIONS_PROPERTY = "runConfigurations"

/** The options of a configuration nobody has edited: each takes the default of its type's schema. */
internal const val NO_OPTIONS = "{}"

/** One run configuration type, as the build wrote it. */
internal data class RunSpec(
  val type: String,
  val id: String,
  val name: String,
  val description: String,
  val icon: String?,
  val filePatterns: List<String>,
  val editorSurface: String?,
  val debugFilePatterns: List<String>,
  val gutterFilePatterns: List<String>,
  val tests: TestSpec?,
  /** "Run with Coverage" is offered: the type has `coverage`. */
  val isCoverable: Boolean = false
) {
  companion object {
    fun parseAll(json: String?): Map<String, RunSpec> {
      val entries = json?.let { JsonReader(it).readDocument().itemsOrEmpty() }.orEmpty()
      return entries.map(::from).associateBy { it.type }
    }

    private fun from(entry: JsonValue): RunSpec =
      RunSpec(
        type = entry.requireString(Field.TYPE),
        id = entry.requireString(Field.ID),
        name = entry.requireString(Field.NAME),
        description = entry.requireString(Field.DESCRIPTION),
        icon = entry.member(Field.ICON).stringOrNull(),
        filePatterns = entry.member(Field.FILE_PATTERNS).stringsOrEmpty(),
        editorSurface = entry.member(Field.EDITOR_SURFACE).stringOrNull(),
        debugFilePatterns = entry.member(Field.DEBUG_FILE_PATTERNS).stringsOrEmpty(),
        gutterFilePatterns = entry.member(Field.GUTTER_FILE_PATTERNS).stringsOrEmpty(),
        tests = TestSpec.from(entry.member(TestField.TESTS)),
        isCoverable = entry.member(Field.IS_COVERABLE).booleanOrNull() == true
      )
  }
}

/** What the app says a configuration starts. */
internal data class RunCommand(
  val command: String,
  val args: List<String>,
  val cwd: String?,
  val env: Map<String, String>,
  /** The LCOV report a coverage run writes, absolute; null for any other run. */
  val coverageReport: String? = null
) {
  companion object {
    fun from(value: JsonValue): RunCommand {
      val variables = (value.member(Field.ENV) as? JsonObject)?.members.orEmpty()
      return RunCommand(
        command = value.requireString(Field.COMMAND),
        args = value.member(Field.ARGS).stringsOrEmpty(),
        cwd = value.member(Field.CWD).stringOrNull(),
        env =
          variables.mapValues { (name, text) ->
            text.stringOrNull() ?: throw JsonShapeException("'$name' of env must be a string")
          },
        coverageReport = value.member(Field.COVERAGE_REPORT).stringOrNull()
      )
    }
  }
}

/** The configuration a producer offers for a file. */
internal data class Production(
  val name: String,
  val options: JsonObject
) {
  companion object {
    /** The production of the app's answer, or null when it offers none. */
    fun from(answer: JsonValue): Production? {
      val produced = answer.member(Field.PRODUCED) as? JsonObject ?: return null
      val options =
        produced.member(Field.OPTIONS) as? JsonObject
          ?: throw JsonShapeException("'${Field.OPTIONS}' must be an object")
      return Production(produced.requireString(Field.NAME), options)
    }
  }
}
