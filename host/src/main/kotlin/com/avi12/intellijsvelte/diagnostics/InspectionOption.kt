package com.avi12.intellijsvelte.diagnostics

import com.avi12.intellijsvelte.json.JsonBoolean
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.wire.Field

/** One setting of an inspection, as the build described it; [default] says its type. */
internal data class InspectionOption(
  val key: String,
  val label: String,
  val default: JsonValue,
  val choices: List<String>
) {
  /** The value a stored text stands for; the default when it no longer fits the type or the choices. */
  fun valueOf(stored: String?): JsonValue {
    stored ?: return default
    return when (default) {
      is JsonBoolean -> stored.toBooleanStrictOrNull()?.let(::JsonBoolean)
      is JsonNumber -> stored.toDoubleOrNull()?.let(::JsonNumber)
      else -> JsonString(stored).takeIf { choices.isEmpty() || stored in choices }
    } ?: default
  }

  companion object {
    fun parseAll(options: JsonValue): List<InspectionOption> =
      options.itemsOrEmpty().mapNotNull { entry ->
        val key = entry.member(Field.KEY).stringOrNull() ?: return@mapNotNull null
        InspectionOption(
          key,
          entry.member(Field.LABEL).stringOrNull() ?: key,
          entry.member(Field.VALUE),
          entry.member(Field.CHOICES).stringsOrEmpty()
        )
      }

    /** What the app is sent: every setting with the user's value or its default. */
    fun valuesOf(
      options: List<InspectionOption>,
      stored: Map<String, String>
    ): JsonObject = JsonObject(LinkedHashMap(options.associate { it.key to it.valueOf(stored[it.key]) }))
  }
}
