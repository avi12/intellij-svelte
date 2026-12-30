package com.avi12.intellijsvelte.ui.widgets.layout

import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.interaction.pointer.isPointerTarget
import com.avi12.intellijsvelte.ui.ops.ChildEdit
import com.avi12.intellijsvelte.ui.paint.effects.EffectsPainter
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.motion.transition.Transition
import com.avi12.intellijsvelte.ui.widgets.layout.reveal.RevealLayout
import com.avi12.intellijsvelte.ui.widgets.layout.reveal.RevealSlide
import com.intellij.util.ui.accessibility.ScreenReader
import java.awt.Dimension
import java.awt.Graphics
import javax.swing.JPanel

/** One child that slides into view and out of it: the box grows to the child's height, clipping what is not in yet. */
internal class RevealWidget : Widget() {
  override val component = RevealPanel()
  override val attributes: Map<String, AttributeSetter>
    get() =
      mapOf(Attribute.IS_OPEN to { component.reveal(it.booleanOrNull() ?: false) })

  override fun styleChanged(style: Style) {
    component.transition = style.transitions.of(StyleKey.HEIGHT)
  }

  override fun childrenChanged(
    edits: List<ChildEdit<UiNode>>,
    children: List<UiNode>
  ) {
    component.hold(children.firstOrNull())
  }
}

internal class RevealPanel : JPanel() {
  private var shownShare = 0.0
  private val sight = RevealLayout { shownShare }
  private val slide = RevealSlide(this) { show(it) }

  var transition: Transition? = null

  init {
    isOpaque = false
    layout = sight
  }

  fun hold(child: UiNode?) {
    removeAll()
    sight.childStyle = { child?.style }
    child?.let { add(it.component) }
    show(shownShare)
  }

  fun reveal(isOpen: Boolean) {
    slide.stop()
    val target = 1.0.takeIf { isOpen } ?: 0.0
    val motion = transition
    // What is not on screen yet starts as it should be; a screen reader's user gets no motion
    val isImmediate = motion == null || !isShowing || ScreenReader.isActive()
    if (isImmediate) {
      show(target)
      return
    }
    // What comes into view is laid out before it moves
    show(shownShare, isInView = true)
    slide.start(shownShare, target, motion)
  }

  private fun show(
    share: Double,
    isInView: Boolean = share > 0
  ) {
    shownShare = share
    // A closed one takes no input and no focus
    components.forEach { it.isVisible = isInView }
    revalidate()
    repaint()
  }

  override fun contains(
    x: Int,
    y: Int
  ): Boolean = isPointerTarget(x, y) && super.contains(x, y)

  // As [EffectsPanel] does, which this class cannot extend: a running IDE cannot change a class's superclass
  override fun paintChildren(g: Graphics) {
    if (EffectsPainter.hasEffects(this)) {
      EffectsPainter.paintChildren(this, g)
    } else {
      super.paintChildren(g)
    }
  }

  override fun isPaintingOrigin(): Boolean = EffectsPainter.hasEffects(this)

  // The sizes a style sets are for the panel around it, and never hold the slide
  override fun getPreferredSize(): Dimension = sight.preferredLayoutSize(this)

  override fun getMinimumSize(): Dimension = preferredSize
}
