package com.avi12.intellijsvelte.ui.style.text

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.motion.blend.HALF_WAY
import com.avi12.intellijsvelte.ui.style.motion.blend.Mix

/** `font-variant-caps`: the features of a font that has the letters, and which letters become small capitals. */
internal enum class FontCaps(
  override val wireName: String,
  val features: List<String>,
  /** Whether small letters are drawn as smaller capitals when the font has no such letters. */
  val isSmall: Boolean = false,
  /** Whether the capitals are too. */
  val isAllSmall: Boolean = false
) : Named {
  SMALL("small-caps", listOf("smcp=1"), isSmall = true),
  ALL_SMALL("all-small-caps", listOf("smcp=1", "c2sc=1"), isSmall = true, isAllSmall = true),
  PETITE("petite-caps", listOf("pcap=1"), isSmall = true),
  ALL_PETITE("all-petite-caps", listOf("pcap=1", "c2pc=1"), isSmall = true, isAllSmall = true),
  UNICASE("unicase", listOf("unic=1")),
  TITLING("titling-caps", listOf("titl=1"))
}

/** `font-variant-position`. */
internal enum class FontPosition(
  override val wireName: String,
  val feature: String
) : Named {
  SUB("sub", "subs=1"),
  SUPER("super", "sups=1")
}

internal enum class EmojiLook(
  override val wireName: String
) : Named {
  TEXT("text"),
  EMOJI("emoji")
}

internal enum class TextRendering(
  override val wireName: String
) : Named {
  SPEED("optimizespeed"),
  LEGIBILITY("optimizelegibility"),
  GEOMETRIC("geometricprecision")
}

/** `font-synthesis`: what may be made from another face. */
internal data class FontSynthesis(
  val hasBold: Boolean = true,
  val hasSlant: Boolean = true,
  val hasSmallCaps: Boolean = true,
  val hasPositions: Boolean = true
)

/** `font-size-adjust`: the measure every font of the text shares, null for the one of its first font. */
internal data class SizeAdjust(
  val metric: String,
  val ratio: Double?
)

/** `font-palette`: one of the font's own, by its place or by the ground it is for, with some colors changed. */
internal data class FontPalette(
  val index: Int?,
  val isForDark: Boolean = false,
  val colors: Map<Int, Int> = emptyMap(),
  /** Set for two palettes in one, which has nothing of the above. */
  val mix: PaletteMix? = null
) {
  companion object {
    fun of(json: JsonValue): FontPalette? {
      val named = json.stringOrNull()
      val sides = json.member("mix").itemsOrEmpty()
      val isMix = sides.size == 2
      return when {
        named != null -> FontPalette(index = 0.takeIf { named == "normal" }, isForDark = named == "dark")
        isMix -> FontPalette(index = null, mix = mixOf(json, sides))
        json is JsonObject -> ofRule(json)
        else -> null
      }
    }

    private fun mixOf(
      json: JsonValue,
      sides: List<JsonValue>
    ): PaletteMix {
      val (from, to) = sides.map { of(it) ?: FontPalette(index = 0) }
      val share = json.member("share").doubleOrNull() ?: HALF_WAY
      return PaletteMix(from, to, Mix(share, json.member("isOklab").booleanOrNull() == true))
    }

    // An `@font-palette-values`
    private fun ofRule(json: JsonObject): FontPalette {
      val base = json.member("base")
      val colors =
        json.member("colors").itemsOrEmpty().mapNotNull { item ->
          val pair = item.itemsOrEmpty().mapNotNull { it.intOrNull() }
          pair.takeIf { it.size == 2 }?.let { it.first() to it.last() }
        }
      return FontPalette(base.intOrNull(), base.stringOrNull() == "dark", colors.toMap())
    }
  }
}

/** `palette-mix()`: every color of one palette on its way to that of another. */
internal data class PaletteMix(
  val from: FontPalette,
  val to: FontPalette,
  val mix: Mix
)

/** A face of an `@font-face`, as the style engine chose it for the text. */
internal data class FaceFile(
  val family: String,
  val file: String?,
  val locals: List<String>,
  val weights: IntRange,
  val ranges: List<IntRange>,
  val metrics: FaceMetrics,
  val sizeAdjust: Double,
  val features: List<String>,
  val variations: List<String>,
  val isItalic: Boolean = false
) {
  companion object {
    fun of(json: JsonValue): FaceFile? {
      val family = json.member("family").stringOrNull() ?: return null

      fun share(key: String) = json.member(key).doubleOrNull()

      return FaceFile(
        family = family,
        file = json.member("file").stringOrNull(),
        locals = json.member("locals").stringsOrEmpty(),
        weights = rangeOf(json.member("weights")) ?: (NORMAL_WEIGHT..NORMAL_WEIGHT),
        ranges = json.member("ranges").itemsOrEmpty().mapNotNull(::rangeOf),
        metrics = FaceMetrics(share("ascent"), share("descent"), share("lineGap")),
        sizeAdjust = share("sizeAdjust") ?: 1.0,
        features = json.member("features").stringsOrEmpty(),
        variations = json.member("variations").stringsOrEmpty(),
        isItalic = json.member("isItalic").booleanOrNull() == true
      )
    }

    private fun rangeOf(json: JsonValue): IntRange? {
      val ends = json.itemsOrEmpty().mapNotNull { it.intOrNull() }
      return ends.takeIf { it.size == 2 }?.let { it.first()..it.last() }
    }
  }
}

/** `ascent-override` and its kin, in shares of the font's size; null for the font's own. */
internal data class FaceMetrics(
  val ascent: Double? = null,
  val descent: Double? = null,
  val lineGap: Double? = null
)

internal const val NORMAL_WEIGHT = 400

/** What a text asks of its font beyond a family, a size, a weight and a slant. */
internal data class FontSettings(
  val families: List<String> = emptyList(),
  val faces: List<FaceFile> = emptyList(),
  /** `font-width` in percent. */
  val width: Double? = null,
  /** How far upright letters lean, in degrees. */
  val slant: Double? = null,
  /** Every feature by its tag, as `smcp=1`; the later one of a tag wins. */
  val features: List<String> = emptyList(),
  /** `font-variation-settings`: where a variable font is on its axes, by their tags. */
  val variations: Map<String, Double> = emptyMap(),
  val caps: FontCaps? = null,
  val position: FontPosition? = null,
  val emoji: EmojiLook? = null,
  /** `font-kerning`: null for what the IDE does. */
  val isKerned: Boolean? = null,
  val rendering: TextRendering? = null,
  val sizeAdjust: SizeAdjust? = null,
  val synthesis: FontSynthesis = FontSynthesis(),
  val palette: FontPalette? = null,
  val isOpticallySized: Boolean = true
) {
  val isSet: Boolean
    get() = this != FontSettings()

  /** Whether some of its letters may need another font than the rest. */
  val isDrawn: Boolean
    get() {
      val isMixed = faces.any { it.ranges.isNotEmpty() || it.metrics != FaceMetrics() }
      val isPrecise = rendering == TextRendering.GEOMETRIC
      return isMixed || isPrecise || caps?.isSmall == true || position != null || emoji != null
    }

  companion object {
    private val FEATURE_KEYS =
      listOf(
        StyleKey.FONT_LIGATURES,
        StyleKey.FONT_NUMERIC,
        StyleKey.FONT_EAST_ASIAN,
        StyleKey.FONT_ALTERNATES,
        StyleKey.FONT_FEATURES
      )

    fun parse(json: JsonValue): FontSettings {
      fun isAllowed(key: String) = json.member(key).stringOrNull() != "none"

      return FontSettings(
        families = json.member(StyleKey.FONT_FAMILIES).stringsOrEmpty(),
        faces = json.member(StyleKey.FONT_FACES).itemsOrEmpty().mapNotNull(FaceFile::of),
        width = json.member(StyleKey.FONT_WIDTH).doubleOrNull(),
        slant = json.member(StyleKey.FONT_SLANT).doubleOrNull(),
        features = FEATURE_KEYS.flatMap { json.member(it).stringsOrEmpty() },
        variations = axes(json.member(StyleKey.FONT_VARIATIONS)),
        caps = json.named(StyleKey.FONT_CAPS, FontCaps.entries),
        position = json.named(StyleKey.FONT_POSITION, FontPosition.entries),
        emoji = json.named(StyleKey.FONT_EMOJI, EmojiLook.entries),
        isKerned = json.member(StyleKey.FONT_KERNING).stringOrNull()?.let { it != "none" },
        rendering = json.named(StyleKey.TEXT_RENDERING, TextRendering.entries),
        sizeAdjust = sizeAdjust(json),
        synthesis =
          FontSynthesis(
            hasBold = isAllowed(StyleKey.FONT_SYNTHESIS_WEIGHT),
            hasSlant = isAllowed(StyleKey.FONT_SYNTHESIS_STYLE),
            hasSmallCaps = isAllowed(StyleKey.FONT_SYNTHESIS_CAPS),
            hasPositions = isAllowed(StyleKey.FONT_SYNTHESIS_POSITION)
          ),
        palette = FontPalette.of(json.member(StyleKey.FONT_PALETTE)),
        isOpticallySized = isAllowed(StyleKey.FONT_OPTICAL_SIZING)
      )
    }

    private fun axes(json: JsonValue): Map<String, Double> {
      val members = (json as? JsonObject)?.members.orEmpty()
      return members.mapNotNull { (tag, value) -> value.doubleOrNull()?.let { tag to it } }.toMap()
    }

    private fun sizeAdjust(json: JsonValue): SizeAdjust? {
      val parts = json.member(StyleKey.FONT_SIZE_ADJUST).stringOrNull()?.split(' ') ?: return null
      return SizeAdjust(parts.first(), parts.last().toDoubleOrNull())
    }
  }
}
