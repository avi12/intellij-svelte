package com.avi12.intellijsvelte.ui.nodes

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.interaction.resize.Resizers
import com.avi12.intellijsvelte.ui.paint.LookKeeper
import com.avi12.intellijsvelte.ui.paint.SharePadding
import com.avi12.intellijsvelte.ui.style.Showing
import com.avi12.intellijsvelte.ui.style.StyleApplier
import com.avi12.intellijsvelte.ui.style.effects.TextBox
import com.avi12.intellijsvelte.ui.style.motion.StyleMotions
import com.avi12.intellijsvelte.ui.tooltips.Tooltips

/** The attributes every tag has, and the style a parent lays its children out by. */
internal class CommonAttributes(
  private val onHintsChanged: (UiNode) -> Unit
) {
  private val setters: Map<String, (UiNode, JsonValue) -> Unit> =
    mapOf(
      Attribute.IS_ENABLED to { node, value -> node.widget.control.isEnabled = value.booleanOrNull() ?: true },
      Attribute.IS_VISIBLE to { node, value ->
        node.isVisibleAttribute = value.booleanOrNull() ?: true
        Showing.update(node)
      },
      Attribute.TOOLTIP to { node, value ->
        node.tooltip = value.stringOrNull()
        Tooltips.apply(node)
      },
      // Their words reach the control through Accessibility, which every attribute passes
      Attribute.LABEL to { _, _ -> },
      // Only a stylesheet asks: `:required`, `:invalid`
      Attribute.IS_REQUIRED to { _, _ -> },
      Attribute.DESCRIPTION to { _, _ -> },
      Attribute.LIVE to { _, _ -> },
      Attribute.CONTEXT_MENU to { node, value -> node.interactions?.setContextMenu(value) },
      Attribute.DRAGGABLE to { node, value -> node.interactions?.setDraggable(value) },
      Attribute.DRAG_DATA to { node, value -> node.interactions?.setDragData(value) },
      Attribute.DROP_ACCEPT to { node, value -> node.interactions?.setDropAccept(value) },
      Attribute.STYLE to { node, value ->
        StyleMotions.set(node, Resizers.sized(node.component, value), ::paint)
      }
    )

  /** Gives a node's control its style, and its parent's layout the hints the style sets. */
  fun paint(node: UiNode) =
    LookKeeper.painting(node, ::paint) {
      node.style = Showing.painted(node)
      StyleApplier.apply(node)
      Tooltips.apply(node)
      node.widget.styleChanged(node.style)
      TextBox.apply(node)
      SharePadding.apply(node.component, node.style.box.padding)
      Showing.bare(node)
      onHintsChanged(node)
      Resizers.apply(node.component, node.style) {
        set(node, Attribute.STYLE, node.attributes[Attribute.STYLE] ?: JsonNull)
      }
    }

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
