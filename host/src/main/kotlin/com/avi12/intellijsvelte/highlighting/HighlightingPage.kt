package com.avi12.intellijsvelte.highlighting

import com.avi12.intellijsvelte.PRODUCT_NAME
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field

/** What the color settings page shows, apart from the platform: its title, its tags and its demo text. */
internal object HighlightingPage {
  private const val TAG_PREFIX = "style"

  /** The page's name: the plugin's, which every provider's entry carries. */
  fun title(entries: List<JsonValue>): String =
    entries.firstNotNullOfOrNull { it.member(Field.DISPLAY_NAME).stringOrNull() } ?: PRODUCT_NAME

  /** The demo text's tag of the style at [index]. */
  fun tagOf(index: Int): String = "$TAG_PREFIX$index"

  /** One line per style, its name in its own look. */
  fun demoText(styles: List<HighlightStyle>): String =
    styles.withIndex().joinToString("\n") { (index, style) ->
      val tag = tagOf(index)
      "<$tag>${style.displayName}</$tag>"
    }
}
