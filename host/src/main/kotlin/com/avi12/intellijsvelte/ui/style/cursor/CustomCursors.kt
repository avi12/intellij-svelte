package com.avi12.intellijsvelte.ui.style.cursor

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.effects.SvgBitmap
import java.awt.AlphaComposite
import java.awt.Color
import java.awt.Cursor
import java.awt.Graphics2D
import java.awt.GraphicsEnvironment
import java.awt.Point
import java.awt.Rectangle
import java.awt.RenderingHints
import java.awt.Toolkit
import java.awt.geom.Point2D
import java.awt.image.BufferedImage
import kotlin.math.roundToInt

private const val DRAWINGS = "/intellij-svelte/cursors.json"
private const val GRID = 16.0

/** The side of a system cursor's picture at a scale of 1, and how much of it a drawing takes. */
private const val SYSTEM_SIZE = 32
private const val DRAWN_SHARE = 0.75

/** Cursors made of a picture: the ones AWT has nothing like, drawn from one source with the CSS completion's icons. */
internal object CustomCursors {
  private val drawings by lazy(::readDrawings)
  private val drawn = CursorKind.entries.associateWith { kind -> lazy { runCatching { draw(kind) }.getOrNull() } }

  /** The drawn cursor of [kind], or null when AWT has it or the system takes no pictures. */
  fun of(kind: CursorKind): Cursor? = drawn[kind]?.value

  /** [picture] as a cursor that clicks at [point] of it, never larger than the system lets a cursor be. */
  fun of(
    picture: BufferedImage,
    point: Point2D
  ): Cursor? {
    val side = systemSide(maxOf(picture.width, picture.height)) ?: return null
    val largest = maxOf(picture.width, picture.height).toDouble()
    val scale = minOf(side / maxOf(largest, SYSTEM_SIZE.toDouble()), side / largest)
    return cursor(side, Point2D.Double(point.x * scale, point.y * scale), "intellij-svelte url()") { pen ->
      pen.drawImage(picture, 0, 0, (picture.width * scale).roundToInt(), (picture.height * scale).roundToInt(), null)
    }
  }

  private fun readDrawings(): JsonValue {
    val text = CustomCursors::class.java.getResource(DRAWINGS)?.readText()
    return text?.let { JsonReader(it).readDocument() } ?: JsonNull
  }

  private fun draw(kind: CursorKind): Cursor? {
    val spot = kind.hotSpot ?: return null
    val side = systemSide(SYSTEM_SIZE) ?: return null
    val unit = side * DRAWN_SHARE / GRID
    val point = Point2D.Double(spot.x * unit, spot.y * unit)
    val isBlank = kind == CursorKind.NONE
    if (isBlank) {
      return cursor(side, point, kind.wireName) {}
    }
    val markup = drawings.member(kind.wireName).stringOrNull() ?: return null
    val glyph = SvgBitmap.draw(svg(markup, side * DRAWN_SHARE).toByteArray()) ?: return null
    return cursor(side, point, kind.wireName) { pen -> outlined(pen, glyph, unit) }
  }

  // Black with a white edge, as the systems draw theirs, so it is seen on any color
  private fun outlined(
    pen: Graphics2D,
    glyph: BufferedImage,
    unit: Double
  ) {
    val edge = tinted(glyph, Color.WHITE)
    val reach = unit.roundToInt().coerceAtLeast(1)
    for (across in listOf(-reach, 0, reach)) {
      for (down in listOf(-reach, 0, reach)) {
        pen.drawImage(edge, across, down, null)
      }
    }
    pen.drawImage(glyph, 0, 0, null)
  }

  private fun tinted(
    glyph: BufferedImage,
    color: Color
  ): BufferedImage {
    val copy = BufferedImage(glyph.width, glyph.height, BufferedImage.TYPE_INT_ARGB)
    val pen = copy.createGraphics()
    pen.drawImage(glyph, 0, 0, null)
    pen.composite = AlphaComposite.SrcIn
    pen.color = color
    pen.fill(Rectangle(0, 0, glyph.width, glyph.height))
    pen.dispose()
    return copy
  }

  private fun svg(
    markup: String,
    side: Double
  ) = """<svg xmlns="http://www.w3.org/2000/svg" width="$side" height="$side" viewBox="0 0 16 16" color="#000" """ +
    """stroke="#000" fill="none" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">$markup</svg>"""

  // Null where there is no screen, or a system that takes no picture as its cursor
  private fun systemSide(wanted: Int): Int? {
    if (GraphicsEnvironment.isHeadless()) {
      return null
    }
    val best = Toolkit.getDefaultToolkit().getBestCursorSize(maxOf(wanted, SYSTEM_SIZE), maxOf(wanted, SYSTEM_SIZE))
    return minOf(best.width, best.height).takeIf { it > 0 }
  }

  private fun cursor(
    side: Int,
    point: Point2D,
    name: String,
    paint: (Graphics2D) -> Unit
  ): Cursor {
    val image = BufferedImage(side, side, BufferedImage.TYPE_INT_ARGB)
    val pen = image.createGraphics()
    pen.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON)
    pen.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC)
    paint(pen)
    pen.dispose()
    val spot = Point(point.x.roundToInt().coerceIn(0, side - 1), point.y.roundToInt().coerceIn(0, side - 1))
    return Toolkit.getDefaultToolkit().createCustomCursor(image, spot, name)
  }
}
