package com.avi12.intellijsvelte.ui.widgets.layout

import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.layout.LayoutPlanner
import com.avi12.intellijsvelte.ui.layout.toConstraints
import com.avi12.intellijsvelte.ui.ops.ChildEdit
import com.avi12.intellijsvelte.ui.paint.BoxLook
import com.avi12.intellijsvelte.ui.paint.BoxPainter
import com.avi12.intellijsvelte.ui.style.SizedByStyle
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.resized
import com.intellij.ui.components.JBPanel
import java.awt.Dimension
import java.awt.GridBagLayout
import javax.swing.JComponent

/** A panel lays its children out by its own style and theirs: see [LayoutPlanner]. */
internal open class PanelWidget : Widget() {
  final override val component: JComponent = StyledPanel()
  private var style = Style()
  private var children = emptyList<UiNode>()

  override val attributes: Map<String, AttributeSetter> = emptyMap()

  override fun childrenChanged(
    edits: List<ChildEdit<UiNode>>,
    children: List<UiNode>
  ) {
    this.children = children
    for (edit in edits) {
      when (edit) {
        is ChildEdit.Remove -> component.remove(edit.index)
        is ChildEdit.Insert -> component.add(edit.item.component, null, edit.index)
      }
    }
    refresh()
  }

  override fun childHintsChanged(children: List<UiNode>) = refresh()

  override fun styleChanged(style: Style) {
    this.style = style
    BoxPainter.apply(component, BoxLook.from(style))
    refresh()
  }

  private fun refresh() {
    val layout = component.layout as GridBagLayout
    val cells = LayoutPlanner.plan(style, children.map { it.style })
    children.forEachIndexed { index, child -> layout.setConstraints(child.component, cells[index].toConstraints()) }
    component.revalidate()
    component.repaint()
  }
}

internal class StyledPanel :
  JBPanel<StyledPanel>(GridBagLayout()),
  SizedByStyle {
  private var sizes: Style? = null

  override fun sizeBy(style: Style) {
    sizes = style
    revalidate()
  }

  override fun getPreferredSize(): Dimension = styled(super.getPreferredSize(), sizes?.width, sizes?.height)

  override fun getMinimumSize(): Dimension = styled(super.getMinimumSize(), sizes?.minWidth, sizes?.minHeight)

  override fun getMaximumSize(): Dimension = styled(super.getMaximumSize(), sizes?.maxWidth, sizes?.maxHeight)

  // The superclass asks for these while it is still being built, before the styled sizes exist
  private fun styled(
    natural: Dimension,
    width: Int?,
    height: Int?
  ): Dimension = resized(natural, width, height) ?: natural
}
