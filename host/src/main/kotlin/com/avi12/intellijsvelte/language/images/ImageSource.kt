package com.avi12.intellijsvelte.language.images

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field

/** A picture the app draws, as it arrived: the source of an SVG, or a PNG in base64. */
internal sealed interface ImageSource {
  data class Svg(
    val source: String
  ) : ImageSource

  data class Png(
    val base64: String
  ) : ImageSource

  companion object {
    /** Reads `{ svg }` or `{ png }`; anything else is no picture. */
    fun of(value: JsonValue): ImageSource? =
      value.member(Field.SVG).stringOrNull()?.let(::Svg) ?: value.member(Field.PNG).stringOrNull()?.let(::Png)
  }
}
