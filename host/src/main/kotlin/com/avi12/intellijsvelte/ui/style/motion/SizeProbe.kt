package com.avi12.intellijsvelte.ui.style.motion

import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.motion.blend.RestingSize
import com.intellij.ui.scale.JBUIScale
import javax.swing.SwingUtilities

private const val ALLOW_KEYWORDS = "allow-keywords"

/**
 * How large `auto` is, for `interpolate-size: allow-keywords`: what the node measures now, and what it measures once its
 * new style is laid out. [show] gives the node a style.
 */
internal class SizeProbe(
  private val node: UiNode,
  private val show: (Members) -> Unit,
) : RestingSize {
  private var target = Members()
  private var before: Map<String, JsonValue> = emptyMap()
  private var after: Map<String, JsonValue>? = null

  override val isMeasured: Boolean
    get() = target[StyleKey.INTERPOLATE_SIZE].stringOrNull() == ALLOW_KEYWORDS

  /** Takes a new style, and remembers the sizes of the one that is laid out. */
  fun take(next: Members) {
    target = next
    after = null
    before =
      if (isMeasured) {
        measured()
      } else {
        emptyMap()
      }
  }

  override fun startOf(key: String): JsonValue? = before[key]

  // Laid out only when it is asked for: what is inside the node may arrive with its style, and just after it
  override fun endOf(key: String): JsonValue? {
    val sizes =
      after ?: run {
        show(target)
        SwingUtilities.getRoot(node.component)?.validate()
        measured().also { after = it }
      }
    return sizes[key]
  }

  private fun measured(): Map<String, JsonValue> {
    val component = node.component
    val width = JsonNumber(component.width / JBUIScale.scale(1f).toDouble())
    val height = JsonNumber(component.height / JBUIScale.scale(1f).toDouble())
    return mapOf(
      StyleKey.WIDTH to width,
      StyleKey.MIN_WIDTH to width,
      StyleKey.MAX_WIDTH to width,
      StyleKey.HEIGHT to height,
      StyleKey.MIN_HEIGHT to height,
      StyleKey.MAX_HEIGHT to height,
    )
  }
}
