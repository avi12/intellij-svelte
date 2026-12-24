package com.avi12.intellijsvelte.ui.text.letters

import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.font.FontFamilies
import com.avi12.intellijsvelte.ui.style.font.FontFeatures
import com.avi12.intellijsvelte.ui.style.font.LetterSize
import com.avi12.intellijsvelte.ui.style.font.TextFonts
import com.avi12.intellijsvelte.ui.style.text.EmojiLook
import com.avi12.intellijsvelte.ui.style.text.FaceMetrics
import com.avi12.intellijsvelte.ui.style.text.FontCaps
import java.awt.Font

private const val SMALL_CAPS_SIZE = 0.75
private const val POSITION_SIZE = 0.66
private const val TEXT_FORM = "︎"
private const val EMOJI_FORM = "️"
private const val FIRST_NON_ASCII = 0x80

private data class FaceChoice(
  val font: Font,
  val ranges: List<IntRange>,
  val metrics: FaceMetrics
) {
  fun has(codePoint: Int): Boolean {
    val isInRange = ranges.isEmpty() || ranges.any { codePoint in it }
    return isInRange && font.canDisplay(codePoint)
  }
}

/**
 * Gives each letter the font that has it: the faces of an `@font-face` for their own characters, the families after
 * the first one, and a smaller letter where the font has no small capital or raised one.
 */
internal class FontPicker(
  private val style: Style,
  private val font: Font
) {
  private val settings = style.text.font
  private val choices: List<FaceChoice> by lazy { choices().map { it.copy(font = likeOwn(it.font)) } }
  private val emoji by lazy { FontFamilies.emoji()?.let { Font(it, Font.PLAIN, 1).deriveFont(font.size2D) } }
  private val isMixed = settings.faces.isNotEmpty() || settings.families.size > 1

  fun dress(letter: Letter): Letter {
    val isPicture = letter.look.picture != null
    if (isPicture) {
      return letter
    }
    val fitting = letter.copy(look = fitted(letter))
    return positioned(emojified(small(fitting)))
  }

  private fun fitted(letter: Letter): LetterLook {
    val look = letter.look
    val isOfText = isMixed && look.font == font
    if (!isOfText) {
      return look
    }
    val choice = choices.firstOrNull { it.has(letter.codePoint) }
    val isChosen = choice != null
    if (isChosen) {
      return look.copy(font = choice.font, metrics = choice.metrics)
    }
    // Java looks for a letter in every font only when it starts from one of its own names
    val isMissing = !font.canDisplay(letter.codePoint)
    return if (isMissing) {
      look.copy(font = Font(Font.DIALOG, font.style, 1).deriveFont(font.size2D))
    } else {
      look
    }
  }

  // `font-size-adjust: from-font` makes the letters of every other font as tall as the first one's
  private fun likeOwn(other: Font): Font {
    val adjust = settings.sizeAdjust?.takeIf { it.ratio == null } ?: return other
    return LetterSize.adjusted(other, adjust.copy(ratio = LetterSize.ratioOf(font, adjust.metric)))
  }

  private fun choices(): List<FaceChoice> {
    val asked = settings.families.ifEmpty { listOfNotNull(style.fontFamily) }
    return asked.flatMap { family ->
      val faces = settings.faces.filter { it.family.equals(family, ignoreCase = true) }
      val files =
        faces.mapNotNull { face ->
          TextFonts.ofFace(face, style, font.size2D)?.let { FaceChoice(it, face.ranges, face.metrics) }
        }
      files.ifEmpty {
        listOfNotNull(
          TextFonts.ofFamily(family, style, font.size2D)?.let { FaceChoice(it, emptyList(), FaceMetrics()) }
        )
      }
    }
  }

  private fun small(letter: Letter): Letter {
    val caps = settings.caps?.takeIf { it.isSmall && settings.synthesis.hasSmallCaps } ?: return letter
    val isNative = caps.features.all { FontFeatures.isAvailable(letter.look.font, it) }
    val isShrunk = isSmallened(letter.codePoint, caps)
    val isKept = isNative || !isShrunk
    if (isKept) {
      return letter
    }
    return Letter(letter.text.uppercase(), letter.look.shrunk(SMALL_CAPS_SIZE))
  }

  private fun isSmallened(
    codePoint: Int,
    caps: FontCaps
  ): Boolean = Character.isLowerCase(codePoint) || (caps.isAllSmall && Character.isUpperCase(codePoint))

  private fun emojified(letter: Letter): Letter {
    val look = settings.emoji ?: return letter
    // Digits and signs are emoji in name alone
    val isEmoji = letter.codePoint >= FIRST_NON_ASCII && Character.isEmoji(letter.codePoint)
    if (!isEmoji) {
      return letter
    }
    val isTextual = look == EmojiLook.TEXT
    if (isTextual) {
      return Letter(
        letter.text + TEXT_FORM,
        letter.look.copy(font = Font(Font.DIALOG, font.style, 1).deriveFont(font.size2D))
      )
    }
    return Letter(letter.text + EMOJI_FORM, letter.look.copy(font = emoji ?: letter.look.font))
  }

  private fun positioned(letter: Letter): Letter {
    val position = settings.position?.takeIf { settings.synthesis.hasPositions } ?: return letter
    if (FontFeatures.isAvailable(letter.look.font, position.feature)) {
      return letter
    }
    val shrunk = letter.look.shrunk(POSITION_SIZE)
    val raised = shrunk.copy(raise = letter.look.raise + Rises.of(position) * letter.look.font.size2D)
    return letter.copy(look = raised)
  }

  private fun LetterLook.shrunk(by: Double) = copy(font = font.deriveFont((font.size2D * by).toFloat()))
}
