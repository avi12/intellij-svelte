package com.avi12.intellijsvelte.gutter

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field

/** Where in the gutter an icon stands, as `GutterAlignment` of `src/protocol/areas/editor/markers/gutter.ts` spells it. */
internal enum class GutterAlignment(
  val wireName: String
) {
  LEFT("left"),
  CENTER("center"),
  RIGHT("right");

  companion object {
    fun of(wireName: String?) = entries.firstOrNull { it.wireName == wireName } ?: LEFT
  }
}

/** An entry of a gutter icon's right-click menu: its title, its icon, and the app's function it runs. */
internal data class GutterMenuItem(
  val title: String,
  val icon: JsonValue,
  val clickId: String
) {
  companion object {
    /** Reads `{ title, icon, clickId }`; an entry without a title or a function is none. */
    fun parse(value: JsonValue): GutterMenuItem? {
      val title = value.member(Field.TITLE).stringOrNull() ?: return null
      val clickId = value.member(Field.CLICK_ID).stringOrNull() ?: return null
      return GutterMenuItem(title, value.member(Field.ICON), clickId)
    }
  }
}

/** HTML shown under the pointer, whose `<icon src="N">` draws the N-th of [images]. */
internal data class GutterPopup(
  val html: String,
  val images: List<JsonValue>
)

/**
 * A gutter icon as the app sent it, whoever drew it: a line marker, a highlighter or a preview. One shape, so one
 * renderer serves them all.
 */
internal data class GutterMark(
  val icon: JsonValue,
  val tooltip: String?,
  val label: String?,
  val alignment: GutterAlignment,
  val clickId: String?,
  val popup: GutterPopup?,
  val menu: List<GutterMenuItem>
) {
  /** What a screen reader says for the icon. */
  val accessibleName: String? get() = label ?: tooltip

  companion object {
    /** Reads `{ icon, tooltip, label, alignment, clickId, popup, menu }`; without an icon there is none. */
    fun parse(value: JsonValue): GutterMark? {
      val icon = value.member(Field.ICON).takeIf { it != JsonNull } ?: return null
      return GutterMark(
        icon,
        value.member(Field.TOOLTIP).stringOrNull(),
        value.member(Field.LABEL).stringOrNull(),
        GutterAlignment.of(value.member(Field.ALIGNMENT).stringOrNull()),
        value.member(Field.CLICK_ID).stringOrNull(),
        popupOf(value.member(Field.POPUP)),
        value.member(Field.MENU).itemsOrEmpty().mapNotNull(GutterMenuItem::parse)
      )
    }

    private fun popupOf(value: JsonValue): GutterPopup? {
      val html = value.member(Field.HTML).stringOrNull() ?: return null
      return GutterPopup(html, value.member(Field.IMAGES).itemsOrEmpty())
    }
  }
}
