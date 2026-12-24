package com.avi12.intellijsvelte.ui.interaction.selection

import com.avi12.intellijsvelte.ui.style.UserSelect
import com.avi12.intellijsvelte.ui.widgets.OverflowTooltipLabel
import java.awt.event.MouseAdapter
import java.awt.event.MouseEvent
import javax.swing.JComponent
import javax.swing.JEditorPane
import javax.swing.SwingUtilities
import javax.swing.text.Caret
import javax.swing.text.DefaultCaret

private const val NATIVE_CARET = "intellij-svelte.nativeCaret"

/** `user-select`: which text the user can select. An input keeps its own way, as an editable element does on the web. */
internal object TextSelection {
  fun apply(
    control: JComponent,
    select: UserSelect
  ) {
    when (control) {
      is OverflowTooltipLabel -> control.selection = select
      is JEditorPane -> read(control, select)
    }
  }

  // An HTML pane can be selected by itself: `none` takes it away
  private fun read(
    pane: JEditorPane,
    select: UserSelect
  ) {
    val native = pane.getClientProperty(NATIVE_CARET) as? Caret
    val isKept = select != UserSelect.NONE
    val isUnchanged = isKept == (native == null)
    if (!isUnchanged) {
      pane.putClientProperty(NATIVE_CARET, pane.caret.takeUnless { isKept })
      pane.caret = native ?: PointCaret()
    }
    WholeSelection.apply(pane, select == UserSelect.ALL)
  }
}

/** A caret that only stands at a point: dragging, Shift and Select All move it and select nothing. */
internal class PointCaret : DefaultCaret() {
  init {
    updatePolicy = NEVER_UPDATE
  }

  override fun moveDot(dot: Int) = setDot(dot)
}

/** `user-select: all`: a click selects the whole text. */
internal object WholeSelection : MouseAdapter() {
  fun apply(
    pane: JEditorPane,
    isWhole: Boolean
  ) {
    pane.removeMouseListener(this)
    if (isWhole) {
      pane.addMouseListener(this)
    }
  }

  override fun mouseReleased(event: MouseEvent) {
    (event.component as? JEditorPane)?.selectAll()
  }
}

/**
 * The pane that shows a label's text while it can be selected lies over the label and takes its mouse events: they go on
 * to the label, for its hovering, its context menu and the button it may be in.
 */
internal object LabelEvents : MouseAdapter() {
  fun forward(pane: JEditorPane) {
    pane.removeMouseListener(this)
    pane.addMouseListener(this)
  }

  override fun mouseEntered(event: MouseEvent) = pass(event)

  override fun mouseExited(event: MouseEvent) = pass(event)

  override fun mousePressed(event: MouseEvent) = pass(event)

  override fun mouseReleased(event: MouseEvent) = pass(event)

  override fun mouseClicked(event: MouseEvent) = pass(event)

  private fun pass(event: MouseEvent) {
    val label = event.component.parent ?: return
    label.dispatchEvent(SwingUtilities.convertMouseEvent(event.component, event, label))
  }
}
