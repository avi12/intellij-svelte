package com.avi12.intellijsvelte.themes

import com.avi12.intellijsvelte.decorations.HexColors
import com.avi12.intellijsvelte.json.JsonBoolean
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import java.awt.Color

private const val WILDCARD = "*"

/**
 * What a `.theme.json` sets, ready for the look and feel's defaults: each `ui` key with its value (a palette name
 * resolved to its colour), and the `*` properties that apply to every key ending in them.
 */
internal data class ThemeDefaults(
  val name: String,
  val values: Map<String, Any>,
  val everywhere: Map<String, Color>
)

private fun JsonValue.membersOrEmpty(): Map<String, JsonValue> = (this as? JsonObject)?.members.orEmpty()

private fun valueOf(
  json: JsonValue,
  palette: Map<String, String>
): Any? =
  when (json) {
    is JsonString -> {
      val text = palette[json.value] ?: json.value
      HexColors.parse(text) ?: text
    }

    is JsonNumber -> {
      val number = json.value
      val isWhole = number == Math.rint(number)
      number.toInt().takeIf { isWhole } ?: number
    }

    is JsonBoolean -> {
      json.isTrue
    }

    else -> {
      null
    }
  }

/** The defaults a theme file sets, or null for a file that is no theme. */
internal fun themeDefaults(json: JsonValue): ThemeDefaults? {
  val name = json.member("name").stringOrNull() ?: return null
  val palette =
    json
      .member("colors")
      .membersOrEmpty()
      .mapNotNull { (key, value) ->
        value.stringOrNull()?.let {
          key to
            it
        }
      }.toMap()
  val ui = json.member("ui").membersOrEmpty()
  val values =
    ui
      .filterKeys { it != WILDCARD }
      .mapNotNull { (key, value) ->
        valueOf(value, palette)?.let { key to it }
      }.toMap()
  val everywhere =
    ui[WILDCARD]
      ?.membersOrEmpty()
      .orEmpty()
      .mapNotNull { (key, value) -> (valueOf(value, palette) as? Color)?.let { key to it } }
      .toMap()
  return ThemeDefaults(name, values, everywhere)
}
