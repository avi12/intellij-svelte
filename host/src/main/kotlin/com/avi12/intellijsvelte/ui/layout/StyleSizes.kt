package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.layout.flex.AxisMargins
import com.avi12.intellijsvelte.ui.style.Size
import java.awt.Container
import java.awt.Insets
import kotlin.math.roundToInt

/** The sizes and the margins one child's style sets, in pixels of its border box; null for one the style leaves open. */
internal class StyleSizes(
  item: LayoutItem,
  private val within: Room,
  private val measures: Measures
) {
  private val component = item.component
  private val style = item.style
  private val box = style.box
  val horizontal =
    marginsOf(box.margin.left to style.margin.left, box.margin.right to style.margin.right, within.width)
  val vertical =
    marginsOf(box.margin.top to style.margin.top, box.margin.bottom to style.margin.bottom, within.width)

  // `content-box`: what the padding and the border add to a size the style sets
  private val edges: Insets by lazy(LazyThreadSafetyMode.NONE) {
    (component as? Container)?.insets?.takeIf { box.isContentBox } ?: Insets(0, 0, 0, 0)
  }

  fun width(): Int? = widthOf(box.width.preferred) ?: pixels(style.width, style.widthPercent)

  fun leastWidth(): Int? = widthOf(box.width.least) ?: pixels(style.minWidth, style.minWidthPercent)

  fun mostWidth(): Int? = widthOf(box.width.most) ?: pixels(style.maxWidth, style.maxWidthPercent)

  fun height(width: Int): Int? = heightOf(box.height.preferred, width) ?: tall(style.height)

  fun leastHeight(width: Int): Int? = heightOf(box.height.least, width) ?: tall(style.minHeight)

  fun mostHeight(width: Int): Int? = heightOf(box.height.most, width) ?: tall(style.maxHeight)

  private fun pixels(
    fixed: Int?,
    percent: Double?
  ): Int? {
    val share = percent?.let { share -> within.width?.let { (it * share / WHOLE).roundToInt() } }
    return (share ?: fixed?.let(::scaled))?.plus(edges.total(true))
  }

  private fun tall(fixed: Int?): Int? = fixed?.let { scaled(it) + edges.total(false) }

  fun widthOf(size: Size?): Int? {
    val least = { measures.leastOf(component).width }
    val natural = { measures.naturalOf(component).width }
    return size?.let { AxisContent(within.width, horizontal.total, edges.total(true), least, natural).lengthOf(it) }
  }

  // Down the page, the least and the most a content takes are its height at its width
  fun heightOf(
    size: Size?,
    width: Int
  ): Int? {
    val natural = { measures.heightAt(component, width) }
    return size?.let { AxisContent(within.height, vertical.total, edges.total(false), natural, natural).lengthOf(it) }
  }
}

private const val WHOLE = 100.0

private fun marginsOf(
  before: Pair<Size?, Int>,
  after: Pair<Size?, Int>,
  room: Int?
) = AxisMargins(
  marginOf(before, room),
  marginOf(after, room),
  before.first == Size.Auto,
  after.first == Size.Auto
)

// A share of a margin, up and down too, is of the panel's width
private fun marginOf(
  margin: Pair<Size?, Int>,
  room: Int?
): Int =
  when (val size = margin.first) {
    null -> scaled(margin.second)
    is Size.Fixed -> size.length.against(room) ?: 0
    else -> 0
  }
