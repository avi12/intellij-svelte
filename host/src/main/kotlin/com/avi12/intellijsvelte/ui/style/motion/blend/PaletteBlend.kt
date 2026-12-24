package com.avi12.intellijsvelte.ui.style.motion.blend

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonBoolean
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonValue

/** Between two palettes of a color font: a `palette-mix()` of both, whose colors only the font knows. */
internal object PaletteBlend {
  /** The palette a font draws with by itself. */
  val USUAL: JsonValue = JsonString("normal")

  fun blend(
    from: JsonValue,
    to: JsonValue,
    mix: Mix
  ): JsonValue {
    val share = mix.share.coerceIn(0.0, 1.0)
    return when (share) {
      0.0 -> {
        from
      }

      1.0 -> {
        to
      }

      else -> {
        JsonObject(
          mapOf(
            "mix" to JsonArray(listOf(from, to)),
            "share" to JsonNumber(share),
            "isOklab" to JsonBoolean(true)
          )
        )
      }
    }
  }
}
