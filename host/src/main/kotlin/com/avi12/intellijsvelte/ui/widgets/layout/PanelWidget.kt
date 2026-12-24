package com.avi12.intellijsvelte.ui.widgets.layout

import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.interaction.pointer.isPointerTarget
import com.avi12.intellijsvelte.ui.interaction.resize.Resizers
import com.avi12.intellijsvelte.ui.layout.FlexLayout
import com.avi12.intellijsvelte.ui.ops.ChildEdit
import com.avi12.intellijsvelte.ui.paint.BoxLook
import com.avi12.intellijsvelte.ui.paint.BoxPainter
import com.avi12.intellijsvelte.ui.paint.effects.EffectsPainter
import com.avi12.intellijsvelte.ui.paint.gaps.GapPainter
import com.avi12.intellijsvelte.ui.style.SizedByStyle
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.bounded
import com.avi12.intellijsvelte.ui.style.leastOf
import com.avi12.intellijsvelte.ui.style.mostOf
import com.avi12.intellijsvelte.ui.widgets.layout.scroll.PanelScroll
import com.intellij.ui.components.JBPanel
import java.awt.Dimension
import java.awt.Graphics
import javax.swing.JComponent

/** A panel lays its children out by its own style and theirs: see [FlexChildren]. */
internal open class PanelWidget : Widget() {
  final override val component: JComponent = StyledPanel()
  private var flex = FlexChildren(component)
  private val scroll = PanelScroll(component)
  private var held = emptyList<UiNode>()

  override val attributes: Map<String, AttributeSetter> = emptyMap()

  override fun childrenChanged(
    edits: List<ChildEdit<UiNode>>,
    children: List<UiNode>
  ) {
    held = children
    flex.change(edits, children)
  }

  override fun childHintsChanged(children: List<UiNode>) = flex.refresh()

  override fun styleChanged(style: Style) {
    BoxPainter.apply(component, BoxLook.from(style))
    scroll.update(style, ::moveChildren)
    flex.style = scroll.inner(style)
  }

  private fun moveChildren() {
    flex.change(held.indices.reversed().map { ChildEdit.Remove(it) }, emptyList())
    flex = FlexChildren(scroll.holder)
    flex.change(held.mapIndexed { index, child -> ChildEdit.Insert(index, child) }, held)
  }
}

internal class StyledPanel :
  JBPanel<StyledPanel>(FlexLayout()),
  SizedByStyle {
  private var sizes: Style? = null

  override fun sizeBy(style: Style) {
    sizes = style
    revalidate()
  }

  override fun naturalSize(): Dimension = super.getPreferredSize()

  override fun naturalMinimum(): Dimension = super.getMinimumSize()

  override fun getPreferredSize(): Dimension = bounded(super.getPreferredSize(), sizes)

  override fun contains(
    x: Int,
    y: Int
  ): Boolean = isPointerTarget(x, y) && super.contains(x, y)

  // As [EffectsPanel] does, which this class cannot extend: a running IDE cannot change a class's superclass
  override fun paintChildren(g: Graphics) {
    GapPainter.paint(this, g)
    if (EffectsPainter.hasEffects(this)) {
      EffectsPainter.paintChildren(this, g)
    } else {
      super.paintChildren(g)
    }
    Resizers.paintGrip(this, g)
  }

  override fun isPaintingOrigin(): Boolean = EffectsPainter.hasEffects(this) || Resizers.isResizable(this)

  // Children may lie over each other, so a repaint of one must repaint what lies over it
  override fun isOptimizedDrawingEnabled(): Boolean = (layout as? FlexLayout)?.hasOverlaps != true

  // The superclass asks for these while it is still being built, before the styled sizes exist
  override fun getMinimumSize(): Dimension = sizes?.leastOf(super.getMinimumSize()) ?: super.getMinimumSize()

  override fun getMaximumSize(): Dimension = sizes?.mostOf(super.getMaximumSize()) ?: super.getMaximumSize()
}
