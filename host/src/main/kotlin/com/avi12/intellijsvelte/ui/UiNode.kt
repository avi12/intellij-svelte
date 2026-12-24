package com.avi12.intellijsvelte.ui

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.ui.access.AccessibleSources
import com.avi12.intellijsvelte.ui.interaction.Interactions
import com.avi12.intellijsvelte.ui.style.Look
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.motion.StyleDriver
import javax.swing.JComponent

internal class UiNode(
  val id: Int,
  val tag: String,
  val widget: Widget,
) {
  var parent: UiNode? = null
  var children: List<UiNode> = emptyList()
  var style = Style()

  /** Every attribute the app set and has not unset, in the order it set them, for a swap to hand the widget again. */
  val attributes = LinkedHashMap<String, JsonValue>()

  /** The `tooltip` attribute as the app wrote it; the control shows it wrapped. */
  var tooltip: String? = null

  /** What the node says about itself in words; its control's accessible name and description come from it. */
  var accessible = AccessibleSources()

  /** What the `isVisible` attribute says; the node also hides while its style says `display: none`. */
  var isVisibleAttribute = true
  val look = Look(widget.control)
  val listenedEvents = mutableSetOf<String>()

  /** What moves the style from one the app set to the next, made with the first one. */
  var motion: StyleDriver? = null

  /** The context menu and the drag and drop, set by the registry as it makes the node. */
  var interactions: Interactions? = null

  val component: JComponent
    get() = widget.component
}
