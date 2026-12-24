package com.avi12.intellijsvelte.ui.widgets.picture

import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.language.images.ImageSource
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.interaction.pointer.isPointerTarget
import com.avi12.intellijsvelte.ui.style.Style
import java.awt.Dimension
import java.awt.Graphics
import java.awt.Graphics2D
import java.awt.Rectangle
import javax.accessibility.AccessibleContext
import javax.accessibility.AccessibleRole
import javax.swing.JComponent
import kotlin.math.roundToInt

/** A vector picture drawn by the IDE's own SVG renderer, scaled down to the width the layout gives it. */
internal class SvgImageWidget : Widget() {
  override val component = ScaledPicture()
  override val attributes: Map<String, AttributeSetter>
    get() =
      mapOf(
        Attribute.SVG to { component.source = it.stringOrNull()?.let(ImageSource::Svg) },
        Attribute.IS_ANIMATING to { component.isAnimating = it.booleanOrNull() == true }
      )

  override fun styleChanged(style: Style) {
    component.picture = component.picture.paintedAs(style)
  }
}

/**
 * Draws a picture at the width it is given, never larger than it is by itself, with its aspect ratio kept. It asks
 * for no width of its own, so the layout decides the width and a wide diagram never widens a tool window; the height
 * it asks for follows the width. A picture CSS gives a size asks for that size and fills it, enlarged if need be.
 */
internal class ScaledPicture : JComponent() {
  private var laidOutWidth = 0

  /** The picture as a stylesheet paints and fits it. */
  var picture = StyledSource()
    set(value) {
      val isOther = value.shown != field.shown
      field = value
      if (isOther) {
        replay()
      }
      revalidate()
      repaint()
    }

  var source: ImageSource?
    get() = picture.written
    set(value) {
      picture = picture.of(value)
    }

  /** Whether the SVG's own animation plays; a still picture is drawn as before. */
  var isAnimating = false
    set(value) {
      val isChanged = field != value
      field = value
      if (isChanged) {
        replay()
        repaint()
      }
    }

  private var playback: SvgPlayback? = null

  init {
    isOpaque = false
  }

  private fun replay() {
    playback?.stop()
    val svg = (picture.shown as? ImageSource.Svg)?.source
    playback = svg?.takeIf { isAnimating }?.let { SvgPlayback.of(this, it) }
    playback?.start()
  }

  override fun contains(
    x: Int,
    y: Int
  ): Boolean = isPointerTarget(x, y) && super.contains(x, y)

  override fun addNotify() {
    super.addNotify()
    playback?.start()
  }

  override fun removeNotify() {
    playback?.stop()
    super.removeNotify()
  }

  /** The size the picture is drawn at inside a width, in pixels; empty when there is no picture. */
  fun fitted(width: Int): Dimension {
    val icon = picture.natural ?: return Dimension(0, 0)
    val isStyled = isPreferredSizeSet
    var widest = width
    if (!isStyled) {
      widest = minOf(width, icon.iconWidth)
    }
    val ratio = icon.iconHeight.toDouble() / icon.iconWidth.coerceAtLeast(1)
    var tallest = Int.MAX_VALUE
    if (isStyled) {
      tallest = super.getPreferredSize().height
    }
    val drawnWidth = minOf(widest, (tallest / ratio).roundToInt()).coerceAtLeast(1)
    val drawnHeight = (drawnWidth * ratio).roundToInt()
    return Dimension(drawnWidth, drawnHeight.coerceAtLeast(1))
  }

  override fun getPreferredSize(): Dimension {
    if (isPreferredSizeSet) {
      return super.getPreferredSize()
    }
    val edges = insets
    val room = (width - edges.left - edges.right).coerceAtLeast(1)
    val tall = fitted(room).height.takeIf { picture.natural != null } ?: 0
    return Dimension(1, tall + edges.top + edges.bottom)
  }

  override fun getMinimumSize(): Dimension {
    if (isMinimumSizeSet) {
      return super.getMinimumSize()
    }
    return preferredSize
  }

  override fun setBounds(
    x: Int,
    y: Int,
    width: Int,
    height: Int
  ) {
    super.setBounds(x, y, width, height)
    val isResized = width != laidOutWidth
    if (isResized) {
      laidOutWidth = width
      revalidate()
    }
  }

  // A bare JComponent has no accessible context, so naming the picture would fail
  override fun getAccessibleContext(): AccessibleContext =
    accessibleContext ?: object : AccessibleJComponent() {
      override fun getAccessibleRole() = AccessibleRole.ICON
    }.also { accessibleContext = it }

  override fun paintComponent(graphics: Graphics) {
    val edges = insets
    val room = Rectangle(edges.left, edges.top, width - edges.left - edges.right, height - edges.top - edges.bottom)
    val area = Rectangle(room.location, fitted(room.width))
    val canvas = graphics.create() as? Graphics2D ?: return
    try {
      picture.paint(canvas, picture.fittedInto(room) ?: FittedPicture(area, area), playback)
    } finally {
      canvas.dispose()
    }
  }
}
