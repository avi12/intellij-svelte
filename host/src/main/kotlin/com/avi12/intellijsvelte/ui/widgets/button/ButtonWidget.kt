package com.avi12.intellijsvelte.ui.widgets.button

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.Tag
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.interaction.pointer.isPointerTarget
import com.avi12.intellijsvelte.ui.ops.ChildEdit
import com.avi12.intellijsvelte.ui.paint.BoxLook
import com.avi12.intellijsvelte.ui.paint.ButtonPainter
import com.avi12.intellijsvelte.ui.paint.effects.EffectsPainter
import com.avi12.intellijsvelte.ui.style.SizedByStyle
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.bounded
import com.avi12.intellijsvelte.ui.style.box.isBackgroundElsewhere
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

  init {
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
    component.paint(BoxLook.from(style, style.isBackgroundElsewhere(Tag.BUTTON)), style.color)
    flex.style = style
  }
}

/** A button's look and feel sizes it by its text and icon alone, so one with children asks its layout. */
internal class StyledButton :
  JButton(),
  SizedByStyle {
  private var sizes: Style? = null

  // What the stylesheet last asked, as one value; a theme change replaces the look and feel, so it is asked again
  private var look: Pair<BoxLook, Int?>? = null

  fun paint(
    box: BoxLook,
    color: Int?
  ) {
    look = box to color
    ButtonPainter.apply(this, box, color)
  }

  override fun contains(
    x: Int,
    y: Int
  ): Boolean = isPointerTarget(x, y) && super.contains(x, y)

  // A theme change swaps every component's look and feel for the theme's own, which drops the painted look (a button
  // of a stylesheet's fill and corners turned into the theme's wide, filled button, its icon squeezed out of view)
  override fun updateUI() {
    super.updateUI()
    val (box, color) = look ?: return
    ButtonPainter.apply(this, box, color)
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

  override fun naturalSize(): Dimension {
    val own = super.getPreferredSize()
    // The superclass asks while it is still being built
    val isComposed = componentCount > 0
    return layout?.takeIf { isComposed }?.preferredLayoutSize(this) ?: iconOnlySize() ?: own
  }

  // CSS's `min-width: auto`: a flex line short of room never shrinks a button below its content, whose text and icon
  // do not wrap; a stylesheet's `min-width` still wins
  override fun naturalMinimum(): Dimension = naturalSize()

  override fun getPreferredSize(): Dimension = bounded(naturalSize(), sizes)

  override fun getMinimumSize(): Dimension {
    val content = preferredSize
    val width = sizes?.minWidth ?: return content
    return Dimension(JBUI.scale(width), content.height)
  }
}

// The look and feel widens every button to its 72px minimum; one with only an icon is the icon and its padding, as
// in the IDE's toolbars
private fun StyledButton.iconOnlySize(): Dimension? {
  val shown = icon?.takeIf { text.isNullOrEmpty() && componentCount == 0 } ?: return null
  val padding = insets
  return Dimension(
    shown.iconWidth + padding.left + padding.right,
    shown.iconHeight + padding.top + padding.bottom
  )
}
