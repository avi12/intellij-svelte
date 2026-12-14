package com.avi12.intellijsvelte.mcp

import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.JsonWriter
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field

/**
 * One `<name>.language-model-tool.ts` as the IDE's MCP server lists it: its name, what people and the model read,
 * and its input schema's parts as JSON text (the properties, the required names and the shared definitions).
 */
internal data class ToolSpec(
  val provider: String,
  val title: String,
  val description: String,
  val properties: String,
  val required: Set<String>,
  val definitions: String
) {
  companion object {
    /** The key of `intellij-svelte.properties` the build lists the tools under (`language-model-tool.ts`). */
    private const val PROPERTY = "languageModelTools"
    private const val EMPTY_OBJECT = "{}"

    /** The plugin's tools, read again when a development run rewrites the settings. */
    val all: List<ToolSpec> by HostSettings.derived { parseAll(HostSettings.valueOf(PROPERTY)) }

    /** Reads what the build wrote; an entry with no name or no description is left out, anything broken is none. */
    fun parseAll(json: String?): List<ToolSpec> {
      val entries = json?.let { runCatching { JsonReader(it).readDocument() }.getOrNull() } ?: return emptyList()
      return entries.itemsOrEmpty().mapNotNull { entry ->
        val provider = entry.member(Field.PROVIDER).stringOrNull() ?: return@mapNotNull null
        val description = entry.member(Field.DESCRIPTION).stringOrNull() ?: return@mapNotNull null
        ToolSpec(
          provider = provider,
          title = entry.member(Field.TITLE).stringOrNull() ?: provider,
          description = description,
          properties = objectText(entry.member(Field.PROPERTIES)),
          required = entry.member(Field.REQUIRED).stringsOrEmpty().toSet(),
          definitions = objectText(entry.member(Field.DEFINITIONS))
        )
      }
    }

    private fun objectText(value: JsonValue) = (value as? JsonObject)?.let(JsonWriter::write) ?: EMPTY_OBJECT
  }
}

/** One call of a tool, as the app's `run` is asked: the tool and the arguments, given as the JSON the agent sent. */
internal fun toolRequest(
  provider: String,
  inputJson: String
): JsonValue {
  val input = runCatching { JsonReader(inputJson).readDocument() }.getOrNull() as? JsonObject ?: jsonObject()
  return jsonObject(Field.PROVIDER to provider.toJson(), Field.INPUT to input)
}

/** What a call answered: text for the agent, the same as JSON text when the tool returned an object, and failure. */
internal data class ToolAnswer(
  val text: String,
  val structured: String?,
  val isError: Boolean
) {
  companion object {
    fun of(answer: JsonValue): ToolAnswer {
      val structured = answer.member(Field.STRUCTURED) as? JsonObject
      return ToolAnswer(
        text = answer.member(Field.TEXT).stringOrNull().orEmpty(),
        structured = structured?.let(JsonWriter::write),
        isError = answer.member(Field.IS_ERROR).booleanOrNull() ?: false
      )
    }
  }
}
