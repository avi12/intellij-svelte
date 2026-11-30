package com.avi12.intellijsvelte.webview.page

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import java.awt.Rectangle
import kotlin.math.ceil

/** What the script injected into a page tells the host: data for the plugin, or how tall the page is. */
internal sealed interface PageSignal {
  data class Message(
    val data: JsonValue
  ) : PageSignal

  data class Height(
    val pixels: Int
  ) : PageSignal

  /** The box, in the page's pixels, of the element with a `title` the pointer is on. */
  data class Titled(
    val bounds: Rectangle
  ) : PageSignal

  companion object {
    const val KIND = "kind"
    const val DATA = "data"
    const val HEIGHT = "height"
    const val MESSAGE = "message"
    const val TITLED = "titled"
    const val LEFT = "x"
    const val TOP = "y"
    const val WIDTH = "w"
    const val BOX_HEIGHT = "h"
    private const val MAX_HEIGHT = 100_000.0

    /** The signal a page sent as JSON text, or null for text that is none: a page is never trusted. */
    fun parse(payload: String): PageSignal? {
      val signal = runCatching { JsonReader(payload).readDocument() }.getOrNull() ?: return null
      return when (signal.member(KIND).stringOrNull()) {
        MESSAGE -> Message(signal.member(DATA))
        HEIGHT -> heightOf(signal.member(HEIGHT).doubleOrNull())
        TITLED -> titledOf(signal)
        else -> null
      }
    }

    private fun titledOf(signal: JsonValue): Titled? {
      fun pixels(name: String) = signal.member(name).doubleOrNull()?.toInt()
      val left = pixels(LEFT) ?: return null
      val top = pixels(TOP) ?: return null
      val width = pixels(WIDTH) ?: return null
      val height = pixels(BOX_HEIGHT) ?: return null
      return Titled(Rectangle(left, top, width, height))
    }

    private fun heightOf(pixels: Double?): Height? {
      val height = pixels ?: return null
      return Height(ceil(height).toInt()).takeIf { height in 0.0..MAX_HEIGHT }
    }
  }
}
