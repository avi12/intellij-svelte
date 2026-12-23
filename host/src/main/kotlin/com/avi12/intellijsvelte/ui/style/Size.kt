package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.length.Length

/** What a size property, a margin or `flex-basis` says beyond a plain number of CSS pixels. */
internal sealed interface Size {
  /** `auto`, and `none` for a maximum: the layout decides. */
  data object Auto : Size

  /** `content` of `flex-basis`: what the content asks for, whatever the width or the height says. */
  data object Content : Size

  data object MinContent : Size

  data object MaxContent : Size

  /** The room there is, but no more than the content asks for; [limit] stands for the room. */
  data class FitContent(
    val limit: Length? = null
  ) : Size

  data object Stretch : Size

  data class Fixed(
    val length: Length
  ) : Size

  /** `calc-size()`: a length worked out from what [basis] comes to, which it calls `size()`. */
  data class Calculated(
    val basis: Size,
    val length: Length
  ) : Size

  companion object {
    private const val FIT_CONTENT = "fit-content("
    private const val CALC_SIZE = "calc-size("
    private const val COMMA = ", "

    private val KEYWORDS: Map<String, Size> =
      mapOf(
        "auto" to Auto,
        "content" to Content,
        "min-content" to MinContent,
        "max-content" to MaxContent,
        "fit-content" to FitContent(),
        "stretch" to Stretch
      )

    /** A size as the engine writes it, or null for one this host does not know. */
    fun parse(json: JsonValue): Size? {
      if (json is JsonNumber) {
        return Fixed(Length.Linear(json.value))
      }
      return json.stringOrNull()?.let(::read)
    }

    private fun read(text: String): Size? =
      when {
        text in KEYWORDS -> {
          KEYWORDS[text]
        }

        text.startsWith(FIT_CONTENT) -> {
          Length.read(text.removePrefix(FIT_CONTENT).removeSuffix(")"))?.let(::FitContent)
        }

        text.startsWith(CALC_SIZE) -> {
          calculated(text.removePrefix(CALC_SIZE).removeSuffix(")"))
        }

        else -> {
          Length.read(text)?.let(::Fixed)
        }
      }

    private fun calculated(arguments: String): Size? {
      val basis = read(arguments.substringBefore(COMMA)) ?: return null
      return Length.read(arguments.substringAfter(COMMA))?.let { Calculated(basis, it) }
    }
  }
}
