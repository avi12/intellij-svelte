package com.avi12.intellijsvelte.ui

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.StyleApplier

/** The attributes every tag has, and the style a parent lays its children out by. */
internal class CommonAttributes(
  private val onHintsChanged: (UiNode) -> Unit
) {
  private val setters: Map<String, (UiNode, JsonValue) -> Unit> =
    mapOf(
      Attribute.IS_ENABLED to { node, value -> node.widget.control.isEnabled = value.booleanOrNull() ?: true },
      Attribute.IS_VISIBLE to { node, value ->
        node.isVisibleAttribute = value.booleanOrNull() ?: true
        StyleApplier.updateVisibility(node)
      },
      Attribute.TOOLTIP to { node, value -> node.widget.control.toolTipText = value.stringOrNull() },
      Attribute.STYLE to { node, value ->
        node.style = Style.parse(value)
        StyleApplier.apply(node)
        node.widget.styleChanged(node.style)
        onHintsChanged(node)
      }
    )

  fun set(
    node: UiNode,
    name: String,
    value: JsonValue
  ): Boolean {
    val setter = setters[name] ?: return false
    setter(node, value)
    return true
  }
}
