package com.avi12.intellijsvelte.ui.text

import com.avi12.intellijsvelte.ui.text.lines.FreeRoom
import java.awt.Component
import java.awt.Dimension
import javax.swing.AbstractButton
import javax.swing.JComponent
import javax.swing.JLabel
import javax.swing.text.View
import kotlin.math.roundToInt

/** What a layout asks of a component whose text the host draws; null for any other. */
internal object TextMeasures {
  /** The lines of a component's text when they can go around what floats beside it, null for any other. */
  fun besideOf(component: Component): BesideText? =
    ((component as? JComponent)?.let(TextViews::of)?.text as? StyledText)?.beside

  /** Gives the lines of a component's text all of its width again. */
  fun takeAllRoom(component: Component) {
    val text = besideOf(component)?.takeIf { it.free != null } ?: return
    text.free = null
    component.repaint()
  }

  /**
   * How tall a component is at a width when the host draws its text, null when it does not. [free] is what there is for
   * its lines beside floats.
   */
  fun heightAt(
    component: Component,
    width: Int,
    free: FreeRoom? = null
  ): Int? {
    val view = (component as? JComponent)?.let(TextViews::of) ?: return null
    val look = (component as? JLabel)?.ui ?: (component as? AbstractButton)?.ui ?: return null
    // Everything around the text is as the look and feel has it now
    val around = look.getPreferredSize(component).height - view.getPreferredSpan(View.Y_AXIS).roundToInt()
    val room = TextRoom.widthOf(component, width).toDouble()
    val beside = free?.let { besideOf(component)?.heightIn(room, it) }
    return around + StyledText.whole(beside ?: view.text.heightAt(room))
  }

  /** How far below its top the baseline of its first or last line is, null when the host does not draw its text. */
  fun baselineAt(
    component: Component,
    size: Dimension,
    isLast: Boolean
  ): Int? {
    val text = (component as? JComponent)?.let(TextViews::of)?.text ?: return null
    val spare = size.height - (heightAt(component, size.width) ?: size.height)
    val above = component.insets.top + spare * VerticalPlace.of(component)
    val room = TextRoom.widthOf(component, size.width).toDouble()
    return text.baselineAt(room, isLast)?.let { (above + it).roundToInt() }
  }
}
