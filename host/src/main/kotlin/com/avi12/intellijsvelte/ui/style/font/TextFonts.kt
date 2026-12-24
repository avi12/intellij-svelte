package com.avi12.intellijsvelte.ui.style.font

import com.avi12.intellijsvelte.ui.style.FontAttributes
import com.avi12.intellijsvelte.ui.style.FontFiles
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.text.FaceFile
import com.avi12.intellijsvelte.ui.style.text.FontSettings
import com.intellij.util.ui.JBUI
import java.awt.Font
import java.awt.geom.AffineTransform
import kotlin.math.tan

internal const val BOLD_FROM = 600
private const val REGULAR = 400
private const val BOLD = 700

/** The font a style asks for, made from the one a component has by itself. */
internal object TextFonts {
  private val faces by lazy { FontFaces() }

  private data class Look(
    val weight: Int,
    val isItalic: Boolean,
    val size: Float
  )

  fun derive(
    base: Font,
    style: Style
  ): Font {
    val look =
      Look(
        weight = style.fontWeight ?: (BOLD.takeIf { base.isBold } ?: REGULAR),
        // An angle leans the upright letters instead of taking the italic face
        isItalic = style.text.font.slant == null && (style.isItalic ?: base.isItalic),
        size = style.fontSize?.let { JBUI.scaleFontSize(it.toFloat()).toFloat() } ?: base.size2D
      )
    return dress(chosen(base, style, look), style)
  }

  /** The font of one face, for the letters only it is for. */
  fun ofFace(
    face: FaceFile,
    style: Style,
    size: Float
  ): Font? {
    val isItalic = style.text.font.slant == null && style.isItalic == true
    val look = Look(style.fontWeight ?: REGULAR, isItalic, size)
    return loaded(face, style.text.font, look)?.let { dress(it, style) }
  }

  /** The font of a family the style names after its first one, for letters the first one does not have. */
  fun ofFamily(
    family: String,
    style: Style,
    size: Float
  ): Font? {
    val look = Look(style.fontWeight ?: REGULAR, style.isItalic == true, size)
    return FontFamilies.resolve(family)?.let { dress(installed(it, style.text.font, look), style) }
  }

  // The first family that is there: a file of the plugin's, else an installed one
  private fun chosen(
    base: Font,
    style: Style,
    look: Look
  ): Font {
    val settings = style.text.font
    val asked = settings.families.ifEmpty { listOfNotNull(style.fontFamily) }
    for (family in asked) {
      val own = settings.faces.filter { it.family.equals(family, ignoreCase = true) }
      // A face for a few letters alone does not decide the font of the whole text
      val face =
        own.firstOrNull { it.ranges.isEmpty() || it.ranges.any { range -> 'x'.code in range } } ?: own.firstOrNull()
      val plain =
        style.fontFile?.takeIf { own.isEmpty() && family == style.fontFamily }?.let {
          fromFile(
            it,
            settings,
            look
          )
        }
      val found = face?.let { loaded(it, settings, look) } ?: plain
      val isFound = found != null
      if (isFound) {
        return found
      }
      FontFamilies.resolve(family)?.let { return installed(it, settings, look) }
    }
    return installed(base.family, settings, look)
  }

  private fun fromFile(
    file: String,
    settings: FontSettings,
    look: Look
  ): Font? {
    val edit = FontEdit.of(settings, AxisLook(weight = null, size = cssSize(look)), FontFiles.axesOf(file))
    return FontFiles.load(file, edit)?.deriveFont(flagsOf(look), look.size)
  }

  private fun cssSize(look: Look): Double = look.size / JBUI.scale(1f).toDouble()

  private fun loaded(
    face: FaceFile,
    settings: FontSettings,
    look: Look
  ): Font? {
    val size = (look.size * face.sizeAdjust).toFloat()
    face.locals.firstOrNull(FontFamilies::isInstalled)?.let { return Font(it, flagsOf(look), 1).deriveFont(size) }
    val file = face.file ?: return null
    val axes = AxisLook(look.weight.coerceIn(face.weights).toDouble(), cssSize(look), face.variations)
    val font = FontFiles.load(file, FontEdit.of(settings, axes, FontFiles.axesOf(file))) ?: return null
    // A face that is bold already is not made bolder
    val isBoldMissing = settings.synthesis.hasBold && face.weights.last < BOLD_FROM
    val canLean = settings.synthesis.hasSlant || face.isItalic
    val weight = look.weight.takeIf { isBoldMissing } ?: REGULAR
    val flags = flagsOf(look.copy(weight = weight, isItalic = look.isItalic && canLean))
    return FontFeatures.apply(font.deriveFont(flags, size), face.features)
  }

  private fun installed(
    family: String,
    settings: FontSettings,
    look: Look
  ): Font {
    val face = faces.find(family, look.weight, settings.width, settings.synthesis.hasBold)
    val canLean = settings.synthesis.hasSlant || faces.hasSlant(family)
    val bold = Font.BOLD.takeIf { face.isBold } ?: Font.PLAIN
    val italic = Font.ITALIC.takeIf { look.isItalic && canLean } ?: Font.PLAIN
    return Font(face.name, bold or italic, 1).deriveFont(look.size)
  }

  private fun flagsOf(look: Look): Int {
    val bold = Font.BOLD.takeIf { look.weight >= BOLD_FROM } ?: Font.PLAIN
    return bold or (Font.ITALIC.takeIf { look.isItalic } ?: Font.PLAIN)
  }

  // What any font takes on once it is chosen
  private fun dress(
    chosen: Font,
    style: Style
  ): Font {
    val settings = style.text.font
    val sized = settings.sizeAdjust?.let { LetterSize.adjusted(chosen, it) } ?: chosen
    val caps =
      settings.caps
        ?.features
        .orEmpty()
        .filter { FontFeatures.isAvailable(sized, it) }
    val position = listOfNotNull(settings.position?.feature).filter { FontFeatures.isAvailable(sized, it) }
    val featured = FontFeatures.apply(sized, caps + position + settings.features)
    val dressed = FontAttributes.apply(featured, style.appearance, FontFeatures.attributes(settings))
    val slant = settings.slant ?: return dressed
    return dressed.deriveFont(AffineTransform.getShearInstance(-tan(Math.toRadians(slant)), 0.0))
  }
}
