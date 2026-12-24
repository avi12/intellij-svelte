package com.avi12.intellijsvelte.ui.style.motion.scroll

import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.interaction.scroll.ScrollArea
import com.intellij.ui.scale.JBUIScale
import java.awt.Component
import java.awt.Container
import javax.swing.JComponent
import javax.swing.JScrollPane
import javax.swing.JViewport
import javax.swing.SwingUtilities

/** A scroller on the screen, and the element that passes through it for a view timeline. */
internal data class LiveTimeline(
  val port: JViewport,
  private val isVertical: Boolean,
  val subject: JComponent? = null,
  private val inset: ViewInset = ViewInset()
) {
  /** Where the scroller is now, or null when nothing can scroll and nothing passes by. */
  fun geometry(): ScrollGeometry? {
    val view = port.view ?: return null
    val whole = lengthOf(view.width, view.height)
    val visible = lengthOf(port.extentSize.width, port.extentSize.height)
    val furthest = whole - visible
    val isStill = furthest <= 0 && subject == null
    if (isStill) {
      return null
    }
    return ScrollGeometry(
      offset = lengthOf(port.viewPosition.x, port.viewPosition.y),
      furthest = furthest.coerceAtLeast(0.0),
      port = visible,
      pixel = JBUIScale.scale(1f).toDouble(),
      subject = subject?.let { passingIn(view as? Container, it) ?: return null },
      inset = ViewInset(inset.start ?: padding.start, inset.end ?: padding.end)
    )
  }

  // An inset of `auto` is the room the scroller keeps at its ends
  private val padding: ViewInset
    get() {
      val kept = (port.parent as? ScrollArea)?.scrolling?.padding ?: return ViewInset()
      return ViewInset(kept.top, kept.bottom).takeIf { isVertical } ?: ViewInset(kept.left, kept.right)
    }

  private fun passingIn(
    view: Container?,
    element: JComponent
  ): Subject? {
    val isInside = view != null && SwingUtilities.isDescendingFrom(element, view)
    if (!isInside) {
      return null
    }
    val place = SwingUtilities.convertRectangle(element.parent, element.bounds, view)
    return Subject(lengthOf(place.x, place.y), lengthOf(place.width, place.height))
  }

  private fun lengthOf(
    across: Int,
    down: Int
  ): Double = (down.takeIf { isVertical } ?: across).toDouble()

  companion object {
    /** The timeline [source] is for [node], or null while there is no scroller for it. */
    fun of(
      node: UiNode,
      source: TimelineSource
    ): LiveTimeline? =
      when (source) {
        is TimelineSource.Scroll -> {
          portOf(node, source.scroller)?.let { LiveTimeline(it, source.axis.isVertical) }
        }

        is TimelineSource.View -> {
          portsAround(node).firstOrNull()?.let {
            LiveTimeline(it, source.axis.isVertical, node.component, source.inset)
          }
        }

        else -> {
          null
        }
      }

    private fun portOf(
      node: UiNode,
      choice: ScrollerChoice
    ): JViewport? =
      when (choice) {
        ScrollerChoice.NEAREST -> portsAround(node).firstOrNull()
        ScrollerChoice.ROOT -> portsAround(node).lastOrNull()
        ScrollerChoice.SELF -> ownPort(node)
      }

    private fun portsAround(node: UiNode): Sequence<JViewport> =
      generateSequence(node.component.parent) { it.parent }
        .filterIsInstance<JViewport>()
        // The headers of a scroll pane are viewports too
        .filter { (it.parent as? JScrollPane)?.viewport === it }

    // The scroller of the element itself: not one an element inside it brings
    private fun ownPort(node: UiNode): JViewport? {
      val inside = node.children.map { it.component }
      var level: List<Component> = listOf(node.component)
      while (level.isNotEmpty()) {
        level.firstNotNullOfOrNull { (it as? JScrollPane)?.viewport }?.let { return it }
        level = level.filterIsInstance<Container>().flatMap { it.components.asList() }.filterNot(inside::contains)
      }
      return null
    }
  }
}
