package com.avi12.intellijsvelte.ui.layout.position

import com.avi12.intellijsvelte.ui.style.Align
import com.avi12.intellijsvelte.ui.style.AlignKeyword
import com.avi12.intellijsvelte.ui.style.Display
import com.avi12.intellijsvelte.ui.style.Style
import java.awt.Rectangle

/** Where an element out of the flow is on an axis with no offset: where its panel would have it if it were alone. */
internal class RestPlace(
  /** The content of the panel it is written in. */
  val block: Rectangle,
  val across: InsetAlign = InsetAlign.START,
  val down: InsetAlign = InsetAlign.START
) {
  companion object {
    fun of(
      panel: Style,
      child: Style,
      block: Rectangle
    ): RestPlace {
      val alignment = panel.alignment
      val self = child.alignment
      val across = self.alignSelf ?: alignment.alignItems
      val isRow = panel.direction.isRow
      return when (panel.display) {
        Display.FLEX -> {
          val along = placeOf(alignment.justifyContent)
          RestPlace(block, along.takeIf { isRow } ?: placeOf(across), placeOf(across).takeIf { isRow } ?: along)
        }

        Display.GRID, Display.GRID_LANES -> {
          RestPlace(block, placeOf(self.justifySelf ?: alignment.justifyItems), placeOf(across))
        }

        else -> {
          RestPlace(block)
        }
      }
    }

    private fun placeOf(align: Align): InsetAlign =
      when (align.keyword) {
        AlignKeyword.CENTER, AlignKeyword.SPACE_AROUND, AlignKeyword.SPACE_EVENLY -> InsetAlign.CENTER
        AlignKeyword.END, AlignKeyword.FLEX_END, AlignKeyword.SELF_END, AlignKeyword.RIGHT -> InsetAlign.END
        else -> InsetAlign.START
      }
  }
}
