package com.avi12.intellijsvelte.ui.paint

import com.avi12.intellijsvelte.ui.style.Edges
import com.avi12.intellijsvelte.ui.style.Part
import com.avi12.intellijsvelte.ui.style.ScrollbarWidth
import com.avi12.intellijsvelte.ui.style.SideBorders
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.font.BOLD_FROM

// What each painter needs of a resolved style, in plain values: no Swing here, so the mapping is tested alone.
// A null color means the platform's own; a look that is `isDefault` leaves the native component untouched.

/** The outline, the corners, the padding and the fill of a component's box. */
internal data class BoxLook(
  val background: Int?,
  val borderWidth: Int,
  val borderColor: Int?,
  val radius: Int,
  val padding: Edges,
  val isBorderless: Boolean = false,
  /** Set when the sides differ; each then has its own width. */
  val sides: SideBorders? = null
) {
  val hasOutline: Boolean
    get() = sides?.let { it.widest > 0 } ?: (borderWidth > 0)

  /** Whether the style says what the outline is, so the native one goes. */
  val isOutlineAsked: Boolean
    get() = hasOutline || radius > 0 || isBorderless

  /** Whether the native look has to be replaced by one that paints this box. */
  val isPainted: Boolean
    get() = background != null || hasOutline || radius > 0

  val isDefault: Boolean
    get() = !isPainted && !isBorderless && padding == Edges()

  companion object {
    fun from(style: Style) =
      BoxLook(
        // A background picture is painted by the parent, with the color under it
        background = style.backgroundColor.takeIf { style.effects.backgrounds.isEmpty() },
        borderWidth = style.appearance.borderWidth ?: 0,
        borderColor = style.appearance.borderColor,
        radius = style.appearance.borderRadius ?: 0,
        padding = style.padding,
        isBorderless = style.appearance.borderWidth == 0 && style.appearance.borderSides == null,
        sides = style.appearance.borderSides?.over(style.appearance.borderWidth, style.appearance.borderColor)
      )
  }
}

/** The track and the fill of a progress bar: `background-color` and `accent-color`, or the two web pseudo-elements. */
internal data class ProgressLook(
  val track: Int?,
  val fill: Int?,
  val trackRadius: Int,
  val fillRadius: Int
) {
  val isDefault: Boolean
    get() = track == null && fill == null && trackRadius == 0 && fillRadius == 0

  companion object {
    fun from(style: Style): ProgressLook {
      val track = style.part(Part.TRACK)
      val fill = style.part(Part.FILL)
      val radius = track.appearance.borderRadius ?: style.appearance.borderRadius ?: 0
      return ProgressLook(
        track = track.backgroundColor ?: style.backgroundColor,
        fill = fill.backgroundColor ?: style.appearance.accentColor,
        trackRadius = radius,
        fillRadius = fill.appearance.borderRadius ?: radius
      )
    }
  }
}

/** The scroll bars of a scroll pane: `scrollbar-color` as thumb and track, and `scrollbar-width`. */
internal data class ScrollbarLook(
  val thumb: Int?,
  val track: Int?,
  val width: ScrollbarWidth
) {
  val isDefault: Boolean
    get() = thumb == null && track == null && width == ScrollbarWidth.AUTO

  companion object {
    fun from(style: Style) =
      ScrollbarLook(
        thumb = style.appearance.scrollbarThumb,
        track = style.appearance.scrollbarTrack,
        width = style.appearance.scrollbarWidth ?: ScrollbarWidth.AUTO
      )
  }
}

/** The cursor, the selection and the placeholder of a text input. */
internal data class TextLook(
  val caret: Int?,
  val selectionBackground: Int?,
  val selectionForeground: Int?,
  val placeholder: Int?,
  val isPlaceholderItalic: Boolean = false,
  val isPlaceholderBold: Boolean = false
) {
  companion object {
    fun from(style: Style): TextLook {
      val selection = style.part(Part.SELECTION)
      val placeholder = style.part(Part.PLACEHOLDER)
      return TextLook(
        caret = style.appearance.caretColor,
        selectionBackground = selection.backgroundColor,
        selectionForeground = selection.color,
        placeholder = placeholder.color,
        isPlaceholderItalic = placeholder.isItalic == true,
        isPlaceholderBold = (placeholder.fontWeight ?: 0) >= BOLD_FROM
      )
    }
  }
}
