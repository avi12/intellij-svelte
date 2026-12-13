package com.avi12.intellijsvelte.gutter

import com.avi12.intellijsvelte.colors.CssHex
import com.avi12.intellijsvelte.cosmetics.IconResolver
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field
import com.intellij.ui.scale.JBUIScale
import com.intellij.util.ui.ColorIcon
import java.awt.Color
import java.awt.Component
import java.awt.Graphics
import java.awt.Graphics2D
import java.awt.geom.Rectangle2D
import javax.swing.Icon
import kotlin.math.roundToLong

/** The side of a gutter swatch before scaling, as the IDE's CSS colour markers draw it. */
private const val SWATCH_SIZE = 12

/** What fills a swatch's outline when only the outline is painted. */
private val NO_FILL = Color(0, 0, 0, 0)

/** A gutter icon as the app sent it: `{ colors }`, a swatch, or any icon [IconResolver] draws; null when none can be. */
internal fun gutterIconOf(value: JsonValue): Icon? = swatchOf(value) ?: IconResolver.fromWire(value)

/** The swatch `{ colors }` names, or null when [value] is no swatch or a colour is not `#rrggbb` or `#rrggbbaa`. */
internal fun swatchOf(value: JsonValue): Icon? {
  val spelled = value.member(Field.COLORS).itemsOrEmpty()
  val colors = spelled.mapNotNull { it.stringOrNull()?.let(CssHex::parse) }
  val isEveryColorRead = colors.size == spelled.size
  return swatchIcon(colors).takeIf { isEveryColorRead }
}

/**
 * A swatch as the IDE paints a CSS colour in the gutter (`ColorLineMarkerProvider`): one colour is a plain
 * [ColorIcon], several split its square side by side, the first on the left, inside the same outline.
 */
internal fun swatchIcon(colors: List<Color>): Icon? =
  when (colors.size) {
    0 -> null
    1 -> outlined(colors.single())
    else -> SplitSwatchIcon(colors)
  }

private fun outlined(color: Color): Icon = JBUIScale.scaleIcon(ColorIcon(SWATCH_SIZE, color, true))

/** Where column [iColumn] of [count] starts and ends across [size], on whole device pixels at [scale]. */
internal fun swatchColumn(
  iColumn: Int,
  count: Int,
  size: Int,
  scale: Double
): ClosedFloatingPointRange<Double> {
  fun edge(column: Int) = (column.toDouble() * size * scale / count).roundToLong() / scale
  return edge(iColumn)..edge(iColumn + 1)
}

/** A swatch of several colours side by side, the first on the left, inside the outline a [ColorIcon] draws. */
internal class SplitSwatchIcon(
  private val colors: List<Color>
) : Icon {
  private val outline = outlined(NO_FILL)

  override fun getIconWidth(): Int = outline.iconWidth

  override fun getIconHeight(): Int = outline.iconHeight

  override fun paintIcon(
    component: Component?,
    graphics: Graphics,
    x: Int,
    y: Int
  ) {
    val canvas = graphics.create() as? Graphics2D ?: return
    try {
      val scale = canvas.transform.scaleX
      for ((iColumn, color) in colors.withIndex()) {
        val column = swatchColumn(iColumn, colors.size, iconWidth, scale)
        canvas.color = color
        canvas.fill(
          Rectangle2D.Double(x + column.start, y.toDouble(), column.endInclusive - column.start, iconHeight.toDouble())
        )
      }
    } finally {
      canvas.dispose()
    }
    outline.paintIcon(component, graphics, x, y)
  }

  override fun equals(other: Any?): Boolean = other is SplitSwatchIcon && other.colors == colors

  override fun hashCode(): Int = colors.hashCode()
}
