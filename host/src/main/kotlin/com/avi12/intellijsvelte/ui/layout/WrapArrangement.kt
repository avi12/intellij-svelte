package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.style.Direction
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.Wrap
import com.intellij.util.ui.JBUI
import java.awt.Component
import java.awt.Container
import java.awt.Dimension
import java.awt.Rectangle

/** [FlexWrap] over Swing: the panel's in-flow children, by their cells, in their planned order. */
internal class WrapArrangement(
  private val panel: Style,
  private val children: List<Pair<Component, Cell>>
) {
  private val isRow = panel.direction == Direction.ROW

  /** How large the panel is when its lines fit in [width] (the size of one line when the width is not known yet). */
  fun size(
    parent: Container,
    width: Int
  ): Dimension {
    val edge = parent.insets
    val room = (width - edge.total(true)).takeIf { width > 0 } ?: Int.MAX_VALUE
    val wrapped = FlexWrap.place(items(), rules(room.takeIf { isRow } ?: Int.MAX_VALUE))
    val main = wrapped.mainExtent
    val cross = wrapped.crossExtent
    val (horizontal, vertical) = (main to cross).takeIf { isRow } ?: (cross to main)
    return Dimension(horizontal + edge.total(true), vertical + edge.total(false))
  }

  fun arrange(parent: Container) {
    val edge = parent.insets
    val room = Rectangle(edge.left, edge.top, parent.width - edge.total(true), parent.height - edge.total(false))
    val wrapped = FlexWrap.place(items(), rules(room.width.takeIf { isRow } ?: room.height))
    children.forEachIndexed { index, (component) ->
      val box = wrapped.boxes.getOrNull(index) ?: return@forEachIndexed
      component.bounds =
        if (isRow) {
          Rectangle(room.x + box.main, room.y + box.cross, box.mainSize, box.crossSize)
        } else {
          Rectangle(room.x + box.cross, room.y + box.main, box.crossSize, box.mainSize)
        }
    }
  }

  private fun rules(available: Int) =
    WrapRules(
      available = available,
      mainGap = JBUI.scale(panel.columnGap.takeIf { isRow } ?: panel.rowGap),
      crossGap = JBUI.scale(panel.rowGap.takeIf { isRow } ?: panel.columnGap),
      justify = panel.justifyContent,
      isReverse = panel.wrap == Wrap.WRAP_REVERSE
    )

  private fun items() =
    children.map { (component, cell) ->
      val size = component.preferredSize
      val margin = cell.style.margin
      val horizontal = JBUI.scale(margin.left) to JBUI.scale(margin.right)
      val vertical = JBUI.scale(margin.top) to JBUI.scale(margin.bottom)
      WrapItem(
        main = size.along(isRow),
        cross = size.along(!isRow),
        mainMargins = horizontal.takeIf { isRow } ?: vertical,
        crossMargins = vertical.takeIf { isRow } ?: horizontal,
        grow = cell.style.grow,
        align = cell.style.alignSelf ?: panel.alignItems
      )
    }
}
