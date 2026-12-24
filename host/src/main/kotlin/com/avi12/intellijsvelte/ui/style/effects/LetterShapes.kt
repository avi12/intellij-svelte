package com.avi12.intellijsvelte.ui.style.effects

private const val SMALL_KANA = "ぁぃぅぇぉっゃゅょゎゕゖァィゥェォッャュョヮヵヶ"
private const val FULL_KANA = "あいうえおつやゆよわかけアイウエオツヤユヨワカケ"
private const val WIDE_SPACE = '\u3000'
private const val WIDE_SHIFT = 0xFEE0
private const val MATH_CAPITAL_A = 0x1D434
private const val MATH_SMALL_A = 0x1D44E
private const val PLANCK = 0x210E
private const val MATH_CAPITAL_ALPHA = 0x1D6E2
private const val MATH_SMALL_ALPHA = 0x1D6FC

/** The forms of letters `text-transform` asks for beside their case: a full square, a full kana, a variable. */
internal object LetterShapes {
  fun apply(
    text: String,
    forms: LetterForms
  ): String {
    val wide =
      if (forms.isFullWidth) {
        text.map(::wide).joinToString("")
      } else {
        text
      }
    val kana =
      if (forms.isFullSizeKana) {
        wide.map(::fullKana).joinToString("")
      } else {
        wide
      }
    // `math-auto` is for a variable, which is a text of one letter
    val isVariable = forms.isMath && kana.codePointCount(0, kana.length) == 1
    return if (isVariable) {
      variable(kana.codePointAt(0))
    } else {
      kana
    }
  }

  private fun wide(character: Char): Char =
    when (character) {
      ' ' -> WIDE_SPACE
      in '!'..'~' -> character + WIDE_SHIFT
      else -> character
    }

  private fun fullKana(character: Char): Char =
    SMALL_KANA.indexOf(character).takeIf { it >= 0 }?.let(FULL_KANA::get) ?: character

  private fun variable(letter: Int): String =
    Character.toString(
      when (letter) {
        // The slot of the italic h was taken by the constant of Planck
        'h'.code -> PLANCK

        in 'A'.code..'Z'.code -> MATH_CAPITAL_A + letter - 'A'.code

        in 'a'.code..'z'.code -> MATH_SMALL_A + letter - 'a'.code

        in 'Α'.code..'Ω'.code -> MATH_CAPITAL_ALPHA + letter - 'Α'.code

        in 'α'.code..'ω'.code -> MATH_SMALL_ALPHA + letter - 'α'.code

        else -> letter
      }
    )
}
