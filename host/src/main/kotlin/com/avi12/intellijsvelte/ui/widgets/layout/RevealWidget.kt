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
import com.intellij.util.ui.accessibility.ScreenReader
import java.awt.Dimension
import java.awt.Graphics
import javax.swing.JPanel
import javax.swing.Timer
import kotlin.math.roundToInt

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
    component.removeAll()
    children.firstOrNull()?.let { component.add(it.component) }
    component.revalidate()
    component.repaint()
  }
}

internal class RevealPanel : JPanel(null) {
  private var shownShare = 0.0
  private var timer: Timer? = null

  var transition: Transition? = null

  init {
    isOpaque = false
  }

  fun reveal(isOpen: Boolean) {
    timer?.stop()
    val target = 1.0.takeIf { isOpen } ?: 0.0
    val motion = transition
    // What is not on screen yet starts as it should be; a screen reader's user gets no motion
    val isImmediate = motion == null || !isShowing || ScreenReader.isActive()
    if (isImmediate) {
      show(target)
      return
    }
    val from = shownShare
    val started = System.nanoTime()
    timer =
      Timer(FRAME_MILLIS) {
        val elapsed = (System.nanoTime() - started) / NANOS_PER_MILLI
        // A curve may overshoot, and a box has no height under zero
        show((from + (target - from) * motion.progressAt(elapsed)).coerceAtLeast(0.0))
        val isFinished = motion.isDoneAt(elapsed)
        if (isFinished) {
          timer?.stop()
        }
      }.apply { start() }
  }

  private fun show(share: Double) {
    shownShare = share
    // A closed one takes no input and no focus
    components.forEach { it.isVisible = share > 0 }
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

  override fun getPreferredSize(): Dimension {
    val natural = components.firstOrNull()?.preferredSize ?: return Dimension()
    return Dimension(natural.width, (natural.height * shownShare).roundToInt())
  }

  override fun getMinimumSize(): Dimension = preferredSize

  override fun doLayout() {
    val child = components.firstOrNull() ?: return
    child.isVisible = shownShare > 0
    child.setBounds(0, 0, width, child.preferredSize.height)
  }

  private companion object {
    const val FRAME_MILLIS = 15
    const val NANOS_PER_MILLI = 1_000_000.0
  }
}
