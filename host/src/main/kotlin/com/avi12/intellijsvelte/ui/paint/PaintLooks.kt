package com.avi12.intellijsvelte.ui.paint

import com.avi12.intellijsvelte.ui.style.CaretShape
import com.avi12.intellijsvelte.ui.style.Edges
import com.avi12.intellijsvelte.ui.style.Part
import com.avi12.intellijsvelte.ui.style.ScrollbarWidth
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.box.Borders
import com.avi12.intellijsvelte.ui.style.box.Corners
import com.avi12.intellijsvelte.ui.style.font.BOLD_FROM
import com.avi12.intellijsvelte.ui.text.VerticalControls

// What each painter needs of a resolved style, in plain values: no Swing here, so the mapping is tested alone.
// A null color means the platform's own; a look that is `isDefault` leaves the native component untouched.

/** The border, the corners, the padding and the fill of a component's box. */
internal data class BoxLook(
  val background: Int? = null,
  val borders: Borders = Borders(),
  val corners: Corners = Corners(),
  val padding: Edges = Edges(),
  /** Whether the border is painted by the panel around the component: a picture, or one along a shape. */
  val isBorderElsewhere: Boolean = false,
  /** Whether the panel around the component fills it with the color the style asks for. */
  val isFilledElsewhere: Boolean = false,
  /** `appearance: none`: the native look goes though the style paints nothing in its place. */
  val isBare: Boolean = false
) {
  val hasOutline: Boolean
    get() = borders.isDrawn

  /** Whether the style takes the native border away. */
  val isBorderless: Boolean
    get() = borders.isAsked && !hasOutline

  /** Whether the style says what the outline is, so the native one goes. */
  val isOutlineAsked: Boolean
    get() = hasOutline || !corners.isSquare || isBorderless || isBorderElsewhere || isBare

  /** Whether the native look has to be replaced by one that paints this box. */
  val isPainted: Boolean
    get() =
      background != null || isFilledElsewhere || hasOutline || !corners.isSquare || isBorderElsewhere || isBare

  val isDefault: Boolean
    get() = !isPainted && !isBorderless && padding == Edges()

  companion object {
    /** [isBackgroundElsewhere] says that the panel around the component paints its background, the color included. */
    fun from(
      style: Style,
      isBackgroundElsewhere: Boolean = style.effects.backgrounds.isNotEmpty()
    ): BoxLook {
      val box = style.effects.box
      return BoxLook(
        background = style.backgroundColor.takeIf { !isBackgroundElsewhere },
        borders = box.borders,
        corners = box.corners,
        padding = style.padding,
        isBorderElsewhere = box.borderImage != null || box.borderShapes.isNotEmpty(),
        isFilledElsewhere =
          isBackgroundElsewhere && style.backgroundColor != null && style.effects.backgrounds.isEmpty(),
        isBare = style.interaction.nativeLook != null
      )
    }
  }
}

/** The track and the fill of a progress bar: `background-color` and `accent-color`, or the two web pseudo-elements. */
internal data class ProgressLook(
  val track: Int?,
  val fill: Int?,
  val trackCorners: Corners = Corners(),
  val fillCorners: Corners = Corners(),
  val isBare: Boolean = false,
  /** Whether a vertical bar fills from its bottom, as the theme's own does. */
  val isUpward: Boolean = true
) {
  private val isNative: Boolean
    get() = isUpward && !isBare
  val isDefault: Boolean
    get() = isNative && track == null && fill == null && trackCorners.isSquare && fillCorners.isSquare

  companion object {
    fun from(style: Style): ProgressLook {
      val track = style.part(Part.TRACK)
      val fill = style.part(Part.FILL)
      val corners = listOf(track, style).map { it.effects.box.corners }.firstOrNull { !it.isSquare } ?: Corners()
      return ProgressLook(
        track = track.backgroundColor ?: style.backgroundColor,
        fill = fill.backgroundColor ?: style.appearance.accentColor,
        trackCorners = corners,
        fillCorners =
          fill.effects.box.corners
            .takeIf { !it.isSquare } ?: corners,
        isBare = style.interaction.nativeLook != null,
        isUpward = style.text.writing == null || VerticalControls.isUpward(style)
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
  val isPlaceholderBold: Boolean = false,
  /** Null is the platform's own caret. */
  val caretShape: CaretShape? = null,
  val isCaretSteady: Boolean = false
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
        isPlaceholderBold = (placeholder.fontWeight ?: 0) >= BOLD_FROM,
        caretShape = style.interaction.caretShape,
        isCaretSteady = style.interaction.isCaretSteady
      )
    }
  }
}
