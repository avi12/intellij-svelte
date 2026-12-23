package com.avi12.intellijsvelte.ui.style.font

private const val REGULAR = 400
private const val MEDIUM = 500
private const val BOLD = 700
private const val NORMAL_WIDTH = 100.0

// How the makers of fonts name the faces of a weight and of a width, which Java lists as families of their own
private val WEIGHT_NAMES =
  linkedMapOf(
    100 to listOf("Thin", "Hairline"),
    200 to listOf("ExtraLight", "Extra Light", "UltraLight"),
    300 to listOf("Light"),
    350 to listOf("Semilight", "SemiLight"),
    REGULAR to listOf(""),
    MEDIUM to listOf("Medium"),
    600 to listOf("SemiBold", "Semibold", "DemiBold", "Semi Bold"),
    BOLD to listOf("Bold"),
    800 to listOf("ExtraBold", "Extra Bold", "UltraBold"),
    900 to listOf("Black", "Heavy"),
    950 to listOf("ExtraBlack", "Extra Black")
  )
private val WIDTH_NAMES =
  linkedMapOf(
    50.0 to listOf("Compressed", "UltraCondensed"),
    62.5 to listOf("ExtraCondensed", "Extra Condensed"),
    75.0 to listOf("Condensed", "Cond", "Narrow"),
    87.5 to listOf("SemiCondensed", "Semi Condensed"),
    112.5 to listOf("SemiExpanded", "Semi Expanded"),
    125.0 to listOf("Expanded", "Extended"),
    150.0 to listOf("ExtraExpanded", "Extra Expanded"),
    200.0 to listOf("UltraExpanded")
  )

/** A face of a family: the name Java finds it by, and whether Java still has to make it bold. */
internal data class FaceName(
  val name: String,
  val isBold: Boolean
)

/** Finds the face of an installed family for a weight and a width, in the order CSS looks for one. */
internal class FontFaces(
  private val isInstalled: (String) -> Boolean = FontFamilies::isInstalled
) {
  fun find(
    family: String,
    weight: Int,
    width: Double?,
    canMakeBold: Boolean = true
  ): FaceName {
    val base = widthFamily(family, width ?: NORMAL_WIDTH)
    for (candidate in weightsFrom(weight)) {
      // Java itself takes the bold face of a family, or draws one
      val isPlainBold = candidate == BOLD && (canMakeBold || isInstalled("$base Bold"))
      if (isPlainBold) {
        return FaceName(base, isBold = true)
      }
      val named = WEIGHT_NAMES.getValue(candidate).map { "$base $it".trim() }
      val found = named.firstOrNull { it == base || (candidate != BOLD && isInstalled(it)) }
      val isFound = found != null
      if (isFound) {
        return FaceName(found, isBold = false)
      }
    }
    return FaceName(base, isBold = false)
  }

  /** Whether a family has a slanted face of its own. */
  fun hasSlant(family: String): Boolean = listOf("Italic", "Oblique").any { isInstalled("$family $it") }

  // The face as wide as asked, else the next narrower one for a narrow text and the next wider one for a wide text
  private fun widthFamily(
    family: String,
    width: Double
  ): String {
    val isNarrow = width <= NORMAL_WIDTH
    val (near, far) =
      WIDTH_NAMES.keys.partition {
        if (isNarrow) {
          it <= width
        } else {
          it >= width
        }
      }
    val inOrder =
      if (isNarrow) {
        near.sortedDescending() + NORMAL_WIDTH + far
      } else {
        near + NORMAL_WIDTH +
          far.reversed()
      }
    // The normal width is every family's own name
    val before = inOrder.takeWhile { it != NORMAL_WIDTH }.takeIf { width != NORMAL_WIDTH }.orEmpty()
    return before.firstNotNullOfOrNull { step ->
      WIDTH_NAMES.getValue(step).map { "$family $it" }.firstOrNull(isInstalled)
    } ?: family
  }

  companion object {
    /** The weights to try for one asked, the nearest first as CSS has it. */
    internal fun weightsFrom(weight: Int): List<Int> {
      val all = WEIGHT_NAMES.keys.toList()
      val lighter = all.filter { it < weight }.reversed()
      val heavier = all.filter { it >= weight }
      val isMiddle = weight in REGULAR..MEDIUM
      if (isMiddle) {
        val (toMedium, above) = heavier.partition { it <= MEDIUM }
        return toMedium + lighter + above
      }
      val isLight = weight < REGULAR
      return if (isLight) {
        all.filter { it <= weight }.reversed() + all.filter { it > weight }
      } else {
        heavier + lighter
      }
    }
  }
}
