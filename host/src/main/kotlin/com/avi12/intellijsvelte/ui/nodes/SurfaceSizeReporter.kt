package com.avi12.intellijsvelte.ui.nodes

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.ops.Op
import com.intellij.ui.scale.JBUIScale
import java.awt.Dimension
import java.awt.event.ComponentAdapter
import java.awt.event.ComponentEvent
import java.awt.event.ComponentListener
import java.awt.event.HierarchyEvent
import java.awt.event.HierarchyListener
import javax.swing.JViewport
import kotlin.math.roundToInt

internal const val RESIZE_EVENT = "resize"
private const val WIDTH = "width"
private const val HEIGHT = "height"

/**
 * Tells the app the size of each node it listens to `resize` on (a surface's root, an element that is a container)
 * in CSS pixels, the IDE's scale taken out, whenever it changes: a stylesheet's `@media (max-width: ...)` and
 * `@container (width > ...)` have a width to compare with.
 */
internal class SurfaceSizeReporter(
  private val emit: (node: UiNode, name: String, payload: JsonValue) -> Unit
) {
  private val watched = mutableSetOf<Int>()

  /** A surface's root and every container the app styles listen to `resize`: each gets its size reported. */
  fun watchResized(
    ops: List<Op>,
    node: (Int) -> UiNode?
  ) = ops
    .filterIsInstance<Op.Listen>()
    .filter { it.event == RESIZE_EVENT }
    .forEach { listen -> node(listen.id)?.let(::watch) }

  fun watch(node: UiNode) {
    if (!watched.add(node.id)) {
      return
    }
    val listener =
      object : ComponentAdapter() {
        override fun componentResized(event: ComponentEvent) = report(node)
      }
    node.component.addComponentListener(listener)
    // A page the IDE scrolls (a Settings page) grows with what is in it: its viewport is the window it is seen in.
    // The root is made before it is shown, so the viewport is followed from whenever the root moves into one
    val follower = ViewportFollower(node, listener)
    node.component.addHierarchyListener(follower)
    follower.follow()
    report(node)
  }

  /** Keeps [listener] on the viewport the node is shown in, moving it as the node moves. */
  private inner class ViewportFollower(
    private val node: UiNode,
    private val listener: ComponentListener
  ) : HierarchyListener {
    private var viewport: JViewport? = null

    override fun hierarchyChanged(event: HierarchyEvent) {
      val isMoved = event.changeFlags and HierarchyEvent.PARENT_CHANGED.toLong() != 0L
      if (!isMoved) {
        return
      }
      follow()
    }

    fun follow() {
      val current = scrolledIn(node)
      val isSame = current === viewport
      if (isSame) {
        return
      }
      viewport?.removeComponentListener(listener)
      current?.addComponentListener(listener)
      viewport = current
      report(node)
    }
  }

  private fun report(node: UiNode) {
    val own = node.component.size
    val size = scrolledIn(node)?.extentSize?.let { Dimension(own.width, it.height) } ?: own
    val isUnsized = size.width == 0 && size.height == 0
    if (isUnsized) {
      return
    }
    val scale = JBUIScale.scale(1f)
    emit(
      node,
      RESIZE_EVENT,
      jsonObject(
        WIDTH to (size.width / scale).roundToInt().toJson(),
        HEIGHT to (size.height / scale).roundToInt().toJson()
      )
    )
  }

  /** The viewport a surface's root is scrolled in: its parent is the surface's panel, and that panel the view. */
  private fun scrolledIn(node: UiNode): JViewport? =
    generateSequence(node.component.parent) { it.parent }
      .take(SURFACE_DEPTH)
      .filterIsInstance<JViewport>()
      .firstOrNull()

  private companion object {
    /** The root, the surface's panel, then the viewport that holds the panel. */
    const val SURFACE_DEPTH = 2
  }
}
