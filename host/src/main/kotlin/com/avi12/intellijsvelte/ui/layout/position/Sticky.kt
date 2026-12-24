package com.avi12.intellijsvelte.ui.layout.position

import com.avi12.intellijsvelte.ui.layout.contentBounds
import com.avi12.intellijsvelte.ui.layout.grid.Stretch
import com.avi12.intellijsvelte.ui.layout.scaled
import com.avi12.intellijsvelte.ui.paint.StuckStates
import com.avi12.intellijsvelte.ui.style.Edges
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.length.LengthBasis
import com.avi12.intellijsvelte.ui.style.position.AxisInsets
import com.intellij.ui.scale.JBUIScale
import java.awt.Component
import java.awt.Container
import java.awt.Point
import java.awt.Rectangle
import javax.swing.JComponent
import javax.swing.JViewport
import javax.swing.SwingUtilities
import javax.swing.event.ChangeEvent
import javax.swing.event.ChangeListener

private const val STICKY = "intellij-svelte.sticky"

/** How far an element moves off its place to stay between its insets, without leaving [holder]. */
internal fun stickyStart(
  own: Stretch,
  view: Stretch,
  holder: Stretch,
  before: Double?,
  after: Double?
): Int {
  val last = maxOf(own.start, holder.start + holder.length - own.length)
  val first = minOf(own.start, holder.start)
  val lowest = after?.let { (view.start + view.length - it - own.length).toInt() }
  val highest = before?.let { (view.start + it).toInt() }
  val raised = lowest?.let { own.start.coerceAtMost(it).coerceAtLeast(first) } ?: own.start
  return highest?.let { raised.coerceAtLeast(it).coerceAtMost(last) } ?: raised
}

/**
 * `position: sticky`: an element stays in view while the scroll pane around it scrolls, as far as its panel reaches.
 * It moves with every scroll, so its place in the flow is kept beside it.
 */
internal class Sticky private constructor(
  private val element: JComponent
) : ChangeListener {
  private var style = Style()
  private var home = Point()
  private var viewport: JViewport? = null

  override fun stateChanged(event: ChangeEvent) = stick()

  private fun follow(next: JViewport?) {
    val isSame = next === viewport
    if (isSame) {
      return
    }
    viewport?.removeChangeListener(this)
    next?.addChangeListener(this)
    viewport = next
  }

  private fun stick() {
    val parent = element.parent ?: return follow(null)
    val view = viewport?.let { SwingUtilities.convertRectangle(it, Rectangle(it.extentSize), parent) } ?: return
    val insets = style.placement.insets
    val holder = heldBy(parent, style.margin)
    element.setLocation(along(true, insets.across, view, holder), along(false, insets.down, view, holder))
    StuckStates.note(element, home)
  }

  private fun along(
    isAcross: Boolean,
    insets: AxisInsets,
    view: Rectangle,
    holder: Rectangle
  ): Int {
    val seen = view.along(isAcross)
    val basis = LengthBasis(seen.length.toDouble(), JBUIScale.scale(1f).toDouble())
    val own = Rectangle(home.x, home.y, element.width, element.height).along(isAcross)
    return stickyStart(own, seen, holder.along(isAcross), insets.before?.on(basis), insets.after?.on(basis))
  }

  private fun heldBy(
    parent: Container,
    margin: Edges
  ): Rectangle {
    val content = parent.contentBounds()
    return Rectangle(
      content.x + scaled(margin.left),
      content.y + scaled(margin.top),
      content.width - scaled(margin.left) - scaled(margin.right),
      content.height - scaled(margin.top) - scaled(margin.bottom)
    )
  }

  companion object {
    /** Sticks [child] from where the layout has just put it. */
    fun place(
      child: Component,
      style: Style
    ) {
      val element = child as? JComponent ?: return
      val sticky =
        element.getClientProperty(STICKY) as? Sticky ?: Sticky(element).also { element.putClientProperty(STICKY, it) }
      sticky.style = style
      sticky.home = element.location
      sticky.follow(SwingUtilities.getAncestorOfClass(JViewport::class.java, element) as? JViewport)
      sticky.stick()
    }

    /** An element that is no longer sticky follows no scroll pane. */
    fun release(child: Component) {
      val element = child as? JComponent ?: return
      (element.getClientProperty(STICKY) as? Sticky)?.follow(null)
      element.putClientProperty(STICKY, null)
      StuckStates.forget(element)
    }
  }
}
