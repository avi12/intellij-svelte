package com.avi12.intellijsvelte.ui.layout.position

import java.awt.Component
import java.awt.event.ComponentEvent
import java.awt.event.ComponentListener
import java.awt.event.HierarchyBoundsListener
import java.awt.event.HierarchyEvent
import javax.swing.JComponent

private const val ANCHOR_WATCH = "intellij-svelte.anchorWatch"

/** Places an element again whenever one it is placed by moves, changes size, scrolls or hides. */
internal class AnchorWatch private constructor(
  private val again: () -> Unit
) : ComponentListener,
  HierarchyBoundsListener {
  private var watched = emptySet<Component>()

  private fun follow(anchors: Set<Component>) {
    (watched - anchors).forEach {
      it.removeComponentListener(this)
      it.removeHierarchyBoundsListener(this)
    }
    (anchors - watched).forEach {
      it.addComponentListener(this)
      it.addHierarchyBoundsListener(this)
    }
    watched = anchors
  }

  override fun componentResized(event: ComponentEvent) = again()

  override fun componentMoved(event: ComponentEvent) = again()

  override fun componentShown(event: ComponentEvent) = again()

  override fun componentHidden(event: ComponentEvent) = again()

  override fun ancestorMoved(event: HierarchyEvent) = again()

  override fun ancestorResized(event: HierarchyEvent) = again()

  companion object {
    /** Follows [anchors] for [element] and nothing it followed before; [again] places the element. */
    fun follow(
      element: JComponent,
      anchors: List<Component>,
      again: () -> Unit
    ) {
      val current = element.getClientProperty(ANCHOR_WATCH) as? AnchorWatch
      val watch = current ?: AnchorWatch(again).takeIf { anchors.isNotEmpty() } ?: return
      watch.follow(anchors.toSet())
      element.putClientProperty(ANCHOR_WATCH, watch.takeIf { anchors.isNotEmpty() })
    }
  }
}
