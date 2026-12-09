package com.avi12.intellijsvelte.web.printing

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.windows.PrintingField
import javax.print.DocFlavor
import javax.print.attribute.HashPrintRequestAttributeSet
import javax.print.attribute.PrintRequestAttribute
import javax.print.attribute.Size2DSyntax
import javax.print.attribute.standard.Chromaticity
import javax.print.attribute.standard.Copies
import javax.print.attribute.standard.JobName
import javax.print.attribute.standard.MediaSize
import javax.print.attribute.standard.OrientationRequested
import javax.print.attribute.standard.SheetCollate
import javax.print.attribute.standard.Sides

private const val MICRONS_PER_MILLIMETRE = 1000f

/** The content types a job may have, with what Java's printing calls each. */
internal enum class PrintContent(
  val contentType: String,
  val flavor: DocFlavor
) {
  PDF("application/pdf", DocFlavor.BYTE_ARRAY.PDF),
  PNG("image/png", DocFlavor.BYTE_ARRAY.PNG),
  JPEG("image/jpeg", DocFlavor.BYTE_ARRAY.JPEG),
  TEXT("text/plain", DocFlavor.BYTE_ARRAY.TEXT_PLAIN_UTF_8)
}

private val COLORS =
  mapOf("STANDARD_COLOR" to Chromaticity.COLOR, "STANDARD_MONOCHROME" to Chromaticity.MONOCHROME)
private val DUPLEXES =
  mapOf(
    "NO_DUPLEX" to Sides.ONE_SIDED,
    "LONG_EDGE" to Sides.TWO_SIDED_LONG_EDGE,
    "SHORT_EDGE" to Sides.TWO_SIDED_SHORT_EDGE
  )
private val ORIENTATIONS =
  mapOf("PORTRAIT" to OrientationRequested.PORTRAIT, "LANDSCAPE" to OrientationRequested.LANDSCAPE)

private fun mediaOf(data: JsonValue): PrintRequestAttribute? {
  val width = data.member(PrintingField.WIDTH_MICRONS).intOrNull() ?: return null
  val height = data.member(PrintingField.HEIGHT_MICRONS).intOrNull() ?: return null
  return MediaSize.findMedia(width / MICRONS_PER_MILLIMETRE, height / MICRONS_PER_MILLIMETRE, Size2DSyntax.MM)
}

private fun collationOf(data: JsonValue): SheetCollate? {
  val isCollated = data.member(PrintingField.IS_COLLATED).booleanOrNull() ?: return null
  return SheetCollate.COLLATED.takeIf { isCollated } ?: SheetCollate.UNCOLLATED
}

/** What a job's ticket asks of the printer, as Java's printing says it; what is left out is the printer's default. */
internal fun printAttributes(
  data: JsonValue,
  copies: Int
): HashPrintRequestAttributeSet {
  fun <Value> chosen(
    name: String,
    values: Map<String, Value>
  ): Value? = data.member(name).stringOrNull()?.let(values::get)

  val attributes = HashPrintRequestAttributeSet()
  listOfNotNull(
    JobName(data.requireString(Field.TITLE), null),
    Copies(copies),
    chosen(PrintingField.COLOR, COLORS),
    chosen(PrintingField.DUPLEX, DUPLEXES),
    chosen(PrintingField.ORIENTATION, ORIENTATIONS),
    mediaOf(data),
    collationOf(data)
  ).forEach(attributes::add)
  return attributes
}
