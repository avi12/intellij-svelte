package com.avi12.intellijsvelte.ui.nodes

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.ui.UiNode
import com.intellij.ui.scale.JBUIScale
import java.awt.event.ComponentAdapter
import java.awt.event.ComponentEvent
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

  fun watch(node: UiNode) {
    if (!watched.add(node.id)) {
      return
    }
    node.component.addComponentListener(
      object : ComponentAdapter() {
        override fun componentResized(event: ComponentEvent) = report(node)
      }
    )
    report(node)
  }

  private fun report(node: UiNode) {
    val size = node.component.size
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
}
