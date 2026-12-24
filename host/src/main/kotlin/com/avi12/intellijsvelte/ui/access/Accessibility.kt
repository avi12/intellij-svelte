package com.avi12.intellijsvelte.ui.access

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.style.SpeakAs
import com.intellij.util.ui.accessibility.AccessibleAnnouncerUtil
import javax.accessibility.Accessible

/** Gives each component's `AccessibleContext` the name and description the app's attributes spell, and speaks live changes. */
internal object Accessibility {
  /** Takes one attribute the app set (null [value]: removed) into the node's sources and carries the result to the control. */
  fun update(
    node: UiNode,
    attribute: String,
    value: JsonValue
  ) = carry(node, node.accessible.with(attribute, value.stringOrNull()))

  /** Says the node's name as its style asks for (`speak-as`). */
  fun speakAs(
    node: UiNode,
    ways: Set<SpeakAs>
  ) = carry(node, node.accessible.copy(speakAs = ways))

  private fun carry(
    node: UiNode,
    after: AccessibleSources
  ) {
    val before = node.accessible
    val isUnchanged = after == before
    if (isUnchanged) {
      return
    }
    node.accessible = after
    // A bare JComponent has none until its class gives it one
    val context = node.widget.control.accessibleContext ?: return
    context.accessibleName = AccessibleNames.name(after)
    context.accessibleDescription = AccessibleNames.description(after)
    val canAnnounce = AccessibleNames.shouldAnnounce(before, after) && AccessibleAnnouncerUtil.isAnnouncingAvailable()
    if (canAnnounce) {
      val spoken = AccessibleNames.name(after) ?: return
      AccessibleAnnouncerUtil.announce(Accessible { context }, spoken, after.live == LiveMode.ASSERTIVE)
    }
  }
}
