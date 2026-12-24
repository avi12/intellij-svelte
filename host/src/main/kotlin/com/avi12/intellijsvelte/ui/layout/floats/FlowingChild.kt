package com.avi12.intellijsvelte.ui.layout.floats

import com.avi12.intellijsvelte.ui.layout.LayoutItem
import com.avi12.intellijsvelte.ui.layout.Measures
import com.avi12.intellijsvelte.ui.layout.Room
import com.avi12.intellijsvelte.ui.layout.StyleSizes
import com.avi12.intellijsvelte.ui.text.BesideText
import com.avi12.intellijsvelte.ui.text.TextMeasures
import com.avi12.intellijsvelte.ui.text.TextRoom
import com.avi12.intellijsvelte.ui.text.lines.FreeRoom
import com.avi12.intellijsvelte.ui.text.lines.SideInsets
import java.awt.Rectangle
import javax.swing.JComponent
import kotlin.math.ceil
import kotlin.math.floor

/** The room between [bands] for a text [width] pixels wide whose top left is at [left] and [top] in the panel. */
private class FreeBands(
  private val bands: FloatBands,
  private val left: Int,
  private val top: Int,
  private val width: Int
) : FreeRoom {
  private fun inPanel(height: Double) = floor(top + height).toInt()

  override fun insetsAt(
    top: Double,
    height: Double
  ): SideInsets {
    val (open, close) = bands.openAt(inPanel(top), ceil(height).toInt())
    return SideInsets((open - left).coerceAtLeast(0).toDouble(), (left + width - close).coerceAtLeast(0).toDouble())
  }

  override fun nextBelow(top: Double): Double? = bands.nextPlace(inPanel(top))?.let { (it - this.top).toDouble() }
}

/**
 * A wrapping text beside floats: it is as wide as its panel, and each of its lines takes the room the floats leave it,
 * so they go on under a float that ends sooner than the text.
 */
internal class FlowingChild private constructor(
  private val component: JComponent,
  private val text: BesideText,
  private val room: Int,
  sizes: StyleSizes
) {
  private val across = sizes.horizontal
  private val down = sizes.vertical

  /** How tall it is with its margins when it starts at [top]. */
  fun heightIn(
    bands: FloatBands,
    top: Int
  ): Int = down.total + (TextMeasures.heightAt(component, room - across.total, freeIn(bands, top)) ?: 0)

  /** Puts it in [bounds] of its panel, which is at [top] among the floats, and tells its lines what is free there. */
  fun place(
    bounds: Rectangle,
    bands: FloatBands,
    top: Int
  ) {
    val height = bounds.height - down.total
    component.setBounds(bounds.x + across.before, bounds.y + down.before, room - across.total, height)
    text.free = freeIn(bands, top)
    component.repaint()
  }

  private fun freeIn(
    bands: FloatBands,
    top: Int
  ): FreeRoom? {
    bands.nextEnd(top) ?: return null
    return FreeBands(
      bands,
      across.before + TextRoom.leftOf(component),
      top + down.before + component.insets.top,
      TextRoom.widthOf(component, room - across.total)
    )
  }

  companion object {
    /** The child as such a text, or null for any other and for one whose style gives it a size of its own. */
    fun of(
      item: LayoutItem,
      room: Int,
      measures: Measures
    ): FlowingChild? {
      val component = item.component as? JComponent ?: return null
      val text = TextMeasures.besideOf(component) ?: return null
      val sizes = StyleSizes(item, Room(room), measures)
      val limits =
        listOf(sizes.width(), sizes.leastWidth(), sizes.mostWidth()) +
          listOf(sizes.height(room), sizes.leastHeight(room), sizes.mostHeight(room))
      return FlowingChild(component, text, room, sizes).takeIf { limits.filterNotNull().isEmpty() }
    }
  }
}
