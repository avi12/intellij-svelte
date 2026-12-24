package com.avi12.intellijsvelte.ui.style.font.sfnt

import java.io.ByteArrayOutputStream
import java.nio.ByteBuffer

private const val PHANTOMS = 4
private const val METRIC_SIZE = 4
private const val METRICS_COUNT_AT = 34
private const val WIDEST_AT = 10
private const val GLYPH_COUNT_AT = 4
private const val LOCA_FORMAT_AT = 50
private const val SHARED_COUNT_AT = 6
private const val SHARED_AT = 8
private const val FLAGS_AT = 14
private const val DATA_AT = 16
private const val OFFSETS_AT = 20
private const val STEP = 4

// What describes the axes, and what fitted the outlines to pixels as they were
private val LEFT_OUT =
  listOf("fvar", "gvar", "avar", "cvar", "HVAR", "VVAR", "MVAR", "STAT", "fpgm", "prep", "cvt ", "hdmx", "VDMX", "LTSH")

/**
 * A variable TrueType font set at one place on its axes. Java draws such a font only as it is with no axis moved, so the
 * outlines are moved here and written as a font of one shape.
 */
internal class VariableFont(
  private val tables: FontTables,
  private val axes: FontAxes
) {
  private val glyf = checkNotNull(tables["glyf"])
  private val gvar = checkNotNull(tables["gvar"])
  private val metrics = checkNotNull(tables["hmtx"])
  private val header = checkNotNull(tables["hhea"])
  private val count = checkNotNull(tables["maxp"]).word(GLYPH_COUNT_AT)
  private val places =
    offsets(
      checkNotNull(tables["loca"]),
      0,
      isLong =
        checkNotNull(tables["head"]).word(LOCA_FORMAT_AT) != 0
    )
  private val changes = offsets(gvar, OFFSETS_AT, isLong = gvar.word(FLAGS_AT) and 1 != 0)
  private val metricCount = header.word(METRICS_COUNT_AT)

  private class Glyph(
    val bytes: ByteArray,
    val advance: Int,
    val left: Int
  )

  fun at(values: Map<String, Double>): FontTables {
    val reader = VariationReader(axes.placeOf(values), sharedPeaks())
    val glyphs = List(count) { glyphAt(it, reader) }
    val outlines = ByteArrayOutputStream()
    val loca = ByteBuffer.allocate((count + 1) * Int.SIZE_BYTES).putInt(0)
    val spaces = ByteBuffer.allocate(count * METRIC_SIZE)
    for (glyph in glyphs) {
      outlines.write(glyph.bytes.copyOf((glyph.bytes.size + STEP - 1) / STEP * STEP))
      loca.putInt(outlines.size())
      spaces.putWord(glyph.advance).putWord(glyph.left)
    }
    val changed =
      mapOf(
        "glyf" to outlines.toByteArray(),
        "loca" to loca.array(),
        "hmtx" to spaces.array(),
        "hhea" to
          header.array().copyOf().also { bytes ->
            ByteBuffer.wrap(bytes).putShort(METRICS_COUNT_AT, count.toShort()).putShort(
              WIDEST_AT,
              glyphs
                .maxOf {
                  it.advance
                }.toShort()
            )
          },
        "head" to
          checkNotNull(
            tables["head"]
          ).array().copyOf().also { ByteBuffer.wrap(it).putShort(LOCA_FORMAT_AT, 1) }
      )
    return tables.with(changed + LEFT_OUT.associateWith { null })
  }

  private fun glyphAt(
    index: Int,
    reader: VariationReader
  ): Glyph {
    val advance = metrics.word(minOf(index, metricCount - 1) * METRIC_SIZE)
    val left = leftOf(index)
    val glyph = slice(glyf, places[index], places[index + 1])
    val contours = glyph?.getShort(0)?.toInt() ?: 0
    val outline = glyph?.takeIf { contours > 0 }?.let { Outline.read(it, contours) }
    val composite = glyph?.takeIf { contours < 0 }?.let(Composite::read)
    val points = outline?.across?.size ?: composite?.size ?: 0
    val shifts = GlyphShifts(points + PHANTOMS)
    slice(gvar, gvar.getInt(DATA_AT) + changes[index], gvar.getInt(DATA_AT) + changes[index + 1])
      ?.let { reader.read(it, points + PHANTOMS) }
      ?.forEach { shifts.add(it, outline) }
    // After the points of a glyph come the place it starts at and the one the next glyph does
    val start = shifts.across[points]
    val width = (advance + shifts.across[points + 1] - start).rounded().coerceAtLeast(0)
    val moved = outline?.let { moved(it, shifts) }
    val bytes = moved?.toBytes() ?: composite?.toBytes(shifts) ?: ByteArray(0)
    val edge = moved?.left ?: left
    return Glyph(bytes, width, (edge - start - (outline?.let { it.left - left } ?: 0)).rounded())
  }

  private fun moved(
    outline: Outline,
    shifts: GlyphShifts
  ): Outline {
    val across = DoubleArray(outline.across.size) { outline.across[it] + shifts.across[it] }
    return outline.with(across, DoubleArray(outline.up.size) { outline.up[it] + shifts.up[it] })
  }

  // The glyphs after the last width share it, and have only their left edge
  private fun leftOf(index: Int): Int {
    val isOfPair = index < metricCount
    val at = (index * METRIC_SIZE + Short.SIZE_BYTES).takeIf { isOfPair } ?: ((metricCount + index) * Short.SIZE_BYTES)
    return metrics.getShort(at).toInt()
  }

  private fun sharedPeaks(): List<DoubleArray> {
    val data = gvar.duplicate().position(gvar.getInt(SHARED_AT))
    return List(gvar.word(SHARED_COUNT_AT)) { DoubleArray(axes.axes.size) { data.share() } }
  }

  private fun offsets(
    table: ByteBuffer,
    start: Int,
    isLong: Boolean
  ): IntArray =
    IntArray(count + 1) { index ->
      table.takeIf { isLong }?.getInt(start + index * Int.SIZE_BYTES)
        ?: (table.word(start + index * Short.SIZE_BYTES) * 2)
    }

  private fun slice(
    table: ByteBuffer,
    from: Int,
    to: Int
  ): ByteBuffer? = table.takeIf { to > from }?.slice(from, to - from)
}
