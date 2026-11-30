package com.avi12.intellijsvelte.ui

import com.avi12.intellijsvelte.ui.style.Look
import com.avi12.intellijsvelte.ui.style.Style
import javax.swing.JComponent

internal class UiNode(
  val id: Int,
  val tag: String,
  val widget: Widget
) {
  var parent: UiNode? = null
  var children: List<UiNode> = emptyList()
  var style = Style()

  /** What the `isVisible` attribute says; the node also hides while its style says `display: none`. */
  var isVisibleAttribute = true
  val look = Look(widget.control)
  val listenedEvents = mutableSetOf<String>()

  val component: JComponent
    get() = widget.component
}
