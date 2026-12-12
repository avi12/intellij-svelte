package com.avi12.intellijsvelte.ui.widgets.layout

import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.layout.FlexLayout
import com.avi12.intellijsvelte.ui.ops.ChildEdit
import com.avi12.intellijsvelte.ui.paint.BoxLook
import com.avi12.intellijsvelte.ui.paint.BoxPainter
import com.avi12.intellijsvelte.ui.paint.effects.EffectsPainter
import com.avi12.intellijsvelte.ui.style.SizedByStyle
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.bounded
import com.avi12.intellijsvelte.ui.style.resized
import com.intellij.ui.components.JBPanel
import java.awt.Dimension
import java.awt.Graphics
import javax.swing.JComponent

/** A panel lays its children out by its own style and theirs: see [FlexChildren]. */
internal open class PanelWidget : Widget() {
  final override val component: JComponent = StyledPanel()
  private val flex = FlexChildren(component)

  override val attributes: Map<String, AttributeSetter> = emptyMap()

  override fun childrenChanged(
    edits: List<ChildEdit<UiNode>>,
    children: List<UiNode>
  ) = flex.change(edits, children)

  override fun childHintsChanged(children: List<UiNode>) = flex.refresh()

  override fun styleChanged(style: Style) {
    BoxPainter.apply(component, BoxLook.from(style))
    flex.style = style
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

  override fun getPreferredSize(): Dimension = bounded(super.getPreferredSize(), sizes)

  // As [EffectsPanel] does, which this class cannot extend: a running IDE cannot change a class's superclass
  override fun paintChildren(g: Graphics) {
    if (EffectsPainter.hasEffects(this)) {
      EffectsPainter.paintChildren(this, g)
    } else {
      super.paintChildren(g)
    }
  }

  override fun isPaintingOrigin(): Boolean = EffectsPainter.hasEffects(this)

  // Positioned children may overlap, so a repaint of one must repaint what lies over it
  override fun isOptimizedDrawingEnabled(): Boolean = (layout as? FlexLayout)?.hasPositioned != true

  override fun getMinimumSize(): Dimension = styled(super.getMinimumSize(), sizes?.minWidth, sizes?.minHeight)

  override fun getMaximumSize(): Dimension = styled(super.getMaximumSize(), sizes?.maxWidth, sizes?.maxHeight)

  // The superclass asks for these while it is still being built, before the styled sizes exist
  private fun styled(
    natural: Dimension,
    width: Int?,
    height: Int?
  ): Dimension = resized(natural, width, height) ?: natural
}
