package com.avi12.intellijsvelte.ui.widgets.collection

import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.paint.effects.EffectsPanel
import com.avi12.intellijsvelte.ui.widgets.layout.PanelWidget
import com.avi12.intellijsvelte.ui.widgets.layout.StyledPanel
import com.intellij.util.ui.UIUtil
import java.awt.BorderLayout
import java.awt.Color
import java.awt.Component
import java.awt.Container
import java.awt.Dimension
import javax.swing.JComponent
import javax.swing.plaf.UIResource

/** What the app drew for one row of a list, tree or table: a panel the control paints in place of plain text. */
internal class CellWidget(
  context: WidgetContext
) : PanelWidget() {
  var key = ""
    private set

  override val attributes: Map<String, AttributeSetter> =
    super.attributes +
      (
        Attribute.KEY to {
          key = it.stringOrNull().orEmpty()
          context.notifyParent()
        }
      )
}

/** The cells a collection control owns, by key; the control's renderer asks for the one of the row it paints. */
internal class CellStore {
  private var cells = emptyMap<String, JComponent>()
  private var sizes = emptyMap<String, Dimension>()

  val isEmpty: Boolean
    get() = cells.isEmpty()

  fun adopt(children: List<UiNode>) {
    cells = children.mapNotNull { child -> (child.widget as? CellWidget)?.let { it.key to child.component } }.toMap()
  }

  fun componentFor(key: String): JComponent? = cells[key]

  /** Whether a cell came, went or changed size since the last call: the control must measure its rows again. */
  fun hasChanged(): Boolean {
    val now = cells.mapValues { it.value.preferredSize }
    val isChanged = now != sizes
    sizes = now
    return isChanged
  }

  /** The height the cell of [key] wants, or null when the row has none. */
  fun heightOf(key: String): Int? = cells[key]?.preferredSize?.height
}

/** The one panel a renderer returns: it holds the cell of the row being painted, over the row's own background. */
internal class CellFrame : EffectsPanel(BorderLayout()) {
  fun hold(
    content: JComponent,
    background: Color?
  ): CellFrame {
    removeAll()
    add(content)
    // A panel given no background of its own would paint over the row's selection
    val pending = ArrayDeque<Component>()
    pending.add(content)
    while (pending.isNotEmpty()) {
      val next = pending.removeLast()
      if (next is StyledPanel) {
        // The theme's color, unlike a stylesheet's, is a UIResource or the panels' own
        val isBare = next.background is UIResource || next.background == UIUtil.getPanelBackground()
        next.isOpaque = !isBare
      }
      if (next is Container) {
        pending.addAll(next.components)
      }
    }
    isOpaque = background != null
    this.background = background
    return this
  }
}
