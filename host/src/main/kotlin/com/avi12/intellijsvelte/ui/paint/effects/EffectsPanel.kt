package com.avi12.intellijsvelte.ui.paint.effects

import com.intellij.ui.components.JBPanel
import java.awt.Graphics
import java.awt.LayoutManager

/** A panel that paints its children's effects; with none, it is a plain panel. */
internal open class EffectsPanel(
  layout: LayoutManager?
) : JBPanel<EffectsPanel>(layout) {
  override fun paintChildren(g: Graphics) {
    if (EffectsPainter.hasEffects(this)) {
      EffectsPainter.paintChildren(this, g)
    } else {
      super.paintChildren(g)
    }
  }

  // A child that repaints alone would paint without its effects, so the repaint starts here
  override fun isPaintingOrigin(): Boolean = EffectsPainter.hasEffects(this)
}
