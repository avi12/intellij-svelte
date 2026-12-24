package com.avi12.intellijsvelte.ui.interaction.scroll

import com.avi12.intellijsvelte.ui.interaction.pointer.isPointerTarget
import com.avi12.intellijsvelte.ui.interaction.resize.Resizers
import com.avi12.intellijsvelte.ui.style.ScrollStyle
import com.intellij.ui.components.JBScrollPane
import java.awt.Component
import java.awt.Graphics
import java.awt.event.MouseWheelEvent

/** A scroll pane that scrolls as its style says: what of the wheel it takes, and where it comes to rest. */
internal open class ScrollArea(
  view: Component? = null
) : JBScrollPane(view) {
  // The superclass lays itself out and asks where the pointer is while it is still being built
  private var rest: ScrollRest? = null

  var scrolling = ScrollStyle()
    private set

  fun scrollBy(style: ScrollStyle) {
    scrolling = style
    putClientProperty(IGNORE_SCROLL_LATCHING, true.takeIf { style.isFreeAxis })
    Gutters.apply(this, style.gutter)
    val isResting = style.snapType != null || style.anchoring != null || rest != null
    if (isResting) {
      restOf().restyle()
    }
  }

  /** What keeps the pane at an element; made when a style or an element first asks for it. */
  fun restOf(): ScrollRest = rest ?: ScrollRest(this).also { rest = it }

  /** An element inside is where the pane opens: the next layout goes there. */
  fun openAtTarget() {
    restOf()
    revalidate()
  }

  override fun contains(
    x: Int,
    y: Int
  ): Boolean = isPointerTarget(x, y) && super.contains(x, y)

  override fun paintChildren(g: Graphics) {
    super.paintChildren(g)
    Resizers.paintGrip(this, g)
  }

  // What repaints inside would paint over the grip in the corner
  override fun isPaintingOrigin(): Boolean = super.isPaintingOrigin() || Resizers.isResizable(this)

  // Everything inside has its place only now, so what the user looks at is put back before anything is painted
  override fun validateTree() {
    super.validateTree()
    rest?.laidOut()
  }

  override fun processMouseWheelEvent(event: MouseWheelEvent) {
    if (WheelRules.isKept(this, event)) {
      event.consume()
      return
    }
    // The user takes over from a scroll that is still gliding
    ScrollAxis.entries.forEach { ScrollGlide.stop(it.barOf(this)) }
    super.processMouseWheelEvent(event)
  }
}
