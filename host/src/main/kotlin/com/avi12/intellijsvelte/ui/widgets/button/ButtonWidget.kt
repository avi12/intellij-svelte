package com.avi12.intellijsvelte.ui.widgets.button

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.ops.ChildEdit
import com.avi12.intellijsvelte.ui.paint.BoxLook
import com.avi12.intellijsvelte.ui.paint.ButtonPainter
import com.avi12.intellijsvelte.ui.paint.effects.EffectsPainter
import com.avi12.intellijsvelte.ui.style.SizedByStyle
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.bounded
import com.avi12.intellijsvelte.ui.widgets.WidgetIcon
import com.avi12.intellijsvelte.ui.widgets.layout.FlexChildren
import com.intellij.ide.ui.laf.darcula.ui.DarculaButtonUI
import com.intellij.util.ui.JBUI
import java.awt.Dimension
import java.awt.Graphics
import javax.swing.JButton

/** The IDE's button, showing its text and icon, or the components the app puts inside it. */
internal class ButtonWidget(
  context: WidgetContext
) : Widget() {
  override val component = StyledButton()
  private val flex = FlexChildren(component)
  private val icon = WidgetIcon { component.icon = it }
  override val attributes: Map<String, AttributeSetter>
    get() =
      icon.attributes +
        mapOf(
          Attribute.TEXT to { component.text = it.stringOrNull().orEmpty() },
          Attribute.IS_DEFAULT to {
            component.putClientProperty(DarculaButtonUI.DEFAULT_STYLE_KEY, it.booleanOrNull() ?: false)
            component.repaint()
          }
        )

  private var style: Style? = null

  init {
    // A theme change gives the button the theme's UI again: the stylesheet's look is put back on it
    component.onUiReset = { style?.let(::paint) }
    component.addActionListener { context.emit(EventName.CLICK, JsonNull) }
  }

  override fun childrenChanged(
    edits: List<ChildEdit<UiNode>>,
    children: List<UiNode>
  ) {
    val isPlainButton = children.isEmpty() && component.componentCount == 0
    if (!isPlainButton) {
      flex.change(edits, children)
    }
  }

  override fun childHintsChanged(children: List<UiNode>) = flex.refresh()

  override fun styleChanged(style: Style) {
    this.style = style
    paint(style)
    flex.style = style
  }

  private fun paint(style: Style) = ButtonPainter.apply(component, BoxLook.from(style), style.color)
}

/** A button's look and feel sizes it by its text and icon alone, so one with children asks its layout. */
internal class StyledButton :
  JButton(),
  SizedByStyle {
  private var sizes: Style? = null
  var onUiReset: (() -> Unit)? = null
  private var isResetting = false

  override fun updateUI() {
    super.updateUI()
    val reset = onUiReset ?: return
    if (isResetting) {
      return
    }
    isResetting = true
    try {
      reset()
    } finally {
      isResetting = false
    }
  }

  override fun sizeBy(style: Style) {
    sizes = style
    revalidate()
  }

  override fun paintChildren(g: Graphics) {
    if (EffectsPainter.hasEffects(this)) {
      EffectsPainter.paintChildren(this, g)
    } else {
      super.paintChildren(g)
    }
  }

  override fun isPaintingOrigin(): Boolean = EffectsPainter.hasEffects(this)

  override fun getPreferredSize(): Dimension {
    val own = super.getPreferredSize()
    // The superclass asks while it is still being built
    val isComposed = componentCount > 0
    val natural = layout?.takeIf { isComposed }?.preferredLayoutSize(this) ?: own
    return bounded(natural, sizes)
  }

  override fun getMinimumSize(): Dimension {
    val natural = super.getMinimumSize()
    val width = sizes?.minWidth ?: return natural
    return Dimension(JBUI.scale(width), natural.height)
  }
}
