package com.avi12.intellijsvelte.ui.style.text

import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.length.Length

internal enum class WrapStyle(
  override val wireName: String
) : Named {
  STABLE("stable"),
  BALANCE("balance"),
  PRETTY("pretty")
}

internal enum class WordBreak(
  override val wireName: String
) : Named {
  BREAK_ALL("break-all"),
  KEEP_ALL("keep-all"),
  BREAK_WORD("break-word")
}

internal enum class LineStrictness(
  override val wireName: String
) : Named {
  LOOSE("loose"),
  NORMAL("normal"),
  STRICT("strict"),
  ANYWHERE("anywhere")
}

/** Where a line of a wrapped text sits, and whether its gaps grow to fill it. */
internal enum class LineAlign(
  override val wireName: String
) : Named {
  START("start"),
  CENTER("center"),
  END("end"),
  LEFT("left"),
  RIGHT("right"),
  JUSTIFY("justify")
}

internal enum class Justification(
  override val wireName: String
) : Named {
  NONE("none"),
  WORDS("inter-word"),
  CHARACTERS("inter-character")
}

/** `text-overflow`: what stands at the end of a line that is cut; null is the ellipsis a component cuts with. */
internal data class CutMark(
  val text: String
)

/** `hyphens` and its limits. */
internal data class Hyphenation(
  val isAllowed: Boolean = true,
  val mark: String = "-",
  val leastWord: Int = 0,
  val leastBefore: Int = 0,
  val leastAfter: Int = 0,
  /** The most lines in a row that may end in a broken word. */
  val mostLines: Int? = null
)

/** `text-indent`: before the first line, or before every line but the first when it hangs. */
internal data class Indent(
  val length: Length,
  val isHanging: Boolean = false,
  val isEachLine: Boolean = false
) {
  /** Whether it is a length before one line, which the component's border has room for, as an input's does. */
  val isPlain: Boolean
    get() = length is Length.Linear && length.percent == 0.0 && !isHanging && !isEachLine
}

/** `vertical-align`: a place in a box taller than the text, or how far the text is raised. */
internal sealed interface VerticalAlign {
  enum class Place(
    override val wireName: String
  ) : VerticalAlign,
    Named {
    TOP("top"),
    MIDDLE("middle"),
    BOTTOM("bottom"),
    TEXT_TOP("text-top"),
    TEXT_BOTTOM("text-bottom"),
  }

  enum class Script(
    override val wireName: String,
    /** How far it is raised, in shares of the font's size, as browsers do. */
    val rise: Double
  ) : VerticalAlign,
    Named {
    SUB("sub", -0.2),
    SUPER("super", 0.34),
  }

  data class Raised(
    val by: Length
  ) : VerticalAlign

  companion object {
    fun parse(json: JsonValue): VerticalAlign? {
      val keyword = json.named(StyleKey.VERTICAL_ALIGN, Place.entries + Script.entries)
      return keyword as? VerticalAlign ?: Length.of(json.member(StyleKey.VERTICAL_ALIGN))?.let(::Raised)
    }
  }
}

/** `text-box-trim` and `text-box-edge`: which ends of the text lose their room, and down to what. */
internal data class BoxTrim(
  val isStart: Boolean,
  val isEnd: Boolean,
  val over: String,
  val under: String
)

/** `tab-size`: a number of spaces, or a length. */
internal data class TabSize(
  val spaces: Double? = null,
  val length: Length? = null
)

/** `text-fit`: whether the letters may grow or shrink to fill the box, and by how much at most. */
internal data class TextFit(
  val isGrowing: Boolean,
  val isPerLine: Boolean,
  val limit: Double?
)

/** `text-autospace`: which neighbors of an ideograph get a gap. */
internal data class Autospace(
  val hasLetters: Boolean,
  val hasDigits: Boolean
)

/** How the lines of a text are made; everything left out is what the component does by itself. */
internal data class LineRules(
  val space: WhiteSpace = WhiteSpace(),
  val wrapStyle: WrapStyle? = null,
  val isBreakingLongWords: Boolean = false,
  val wordBreak: WordBreak? = null,
  val strictness: LineStrictness? = null,
  val hyphenation: Hyphenation = Hyphenation(),
  val cut: List<CutMark?>? = null,
  val clamp: Int? = null,
  val isJustified: Boolean = false,
  val lastAlign: LineAlign? = null,
  val justification: Justification? = null,
  val indent: Indent? = null,
  val tab: TabSize? = null,
  val vertical: VerticalAlign? = null,
  val trim: BoxTrim? = null,
  val hanging: Set<String> = emptySet(),
  val autospace: Autospace? = null,
  /** `text-spacing-trim`: whether full-width punctuation loses its empty half at the start of a line, and beside another. */
  val spacingTrim: String? = null,
  val fit: TextFit? = null,
  val wordSpacing: Length? = null
) {
  /**
   * Whether the lines wrap: what the style says, else whether it asks for anything only a wrapped text has. A
   * component's text is one line until then.
   */
  val isWrapping: Boolean
    get() {
      val isAskingForLines = wrapStyle != null || (clamp ?: 1) > 1 || isJustified || lastAlign != null
      val isAskingForBreaks = isBreakingLongWords || wordBreak != null || strictness != null
      return space.isWrapping ?: (isAskingForLines || isAskingForBreaks)
    }

  /** Whether the host lays the lines out: a place in a taller box and a plain indent the component itself has. */
  val isDrawn: Boolean
    get() {
      val own = copy(vertical = vertical.takeIf { it !is VerticalAlign.Place }, indent = indent?.takeIf { !it.isPlain })
      return own != LineRules()
    }

  companion object {
    fun parse(json: JsonValue): LineRules {
      fun words(key: String) = json.words(key)

      val wrap = words(StyleKey.OVERFLOW_WRAP)
      return LineRules(
        space = WhiteSpace.parse(json),
        wrapStyle = json.named(StyleKey.TEXT_WRAP_STYLE, WrapStyle.entries),
        isBreakingLongWords = wrap.isNotEmpty() && "normal" !in wrap,
        wordBreak = json.named(StyleKey.WORD_BREAK, WordBreak.entries),
        strictness = json.named(StyleKey.LINE_BREAK, LineStrictness.entries),
        hyphenation = hyphenation(json),
        cut = cut(json),
        clamp = json.member(StyleKey.LINE_CLAMP).intOrNull(),
        isJustified = LineAlign.JUSTIFY.wireName in words(StyleKey.TEXT_ALIGN),
        lastAlign = json.named(StyleKey.TEXT_ALIGN_LAST, LineAlign.entries),
        justification = json.named(StyleKey.TEXT_JUSTIFY, Justification.entries),
        indent = indent(json),
        tab = tab(json),
        vertical = VerticalAlign.parse(json),
        trim = trim(json),
        hanging = words(StyleKey.HANGING_PUNCTUATION),
        autospace = autospace(words(StyleKey.TEXT_AUTOSPACE)),
        spacingTrim = json.member(StyleKey.TEXT_SPACING_TRIM).stringOrNull(),
        fit = fit(words(StyleKey.TEXT_FIT)),
        wordSpacing = Length.of(json.member(StyleKey.WORD_SPACING))?.takeIf { it != Length.Linear(0.0) }
      )
    }

    private fun hyphenation(json: JsonValue): Hyphenation {
      val limits = json.member(StyleKey.HYPHENATE_LIMIT_CHARS).itemsOrEmpty().map { it.doubleOrNull()?.toInt() ?: 0 }
      return Hyphenation(
        isAllowed = "none" !in json.words(StyleKey.HYPHENS),
        mark = json.member(StyleKey.HYPHENATE_CHARACTER).stringOrNull() ?: "-",
        leastWord = limits.getOrElse(0) { 0 },
        leastBefore = limits.getOrElse(1) { 0 },
        leastAfter = limits.getOrElse(2) { limits.getOrElse(1) { 0 } },
        mostLines = json.member(StyleKey.HYPHENATE_LIMIT_LINES).doubleOrNull()?.toInt()
      )
    }

    // The mark at the start of a line and the one at its end, each null for `clip`
    private fun cut(json: JsonValue): List<CutMark?>? {
      val marks = json.member(StyleKey.TEXT_OVERFLOW).itemsOrEmpty()
      return marks.map { it.stringOrNull()?.let(::CutMark) }.takeIf { it.isNotEmpty() }
    }

    private fun indent(json: JsonValue): Indent? {
      val length = Length.of(json.member(StyleKey.TEXT_INDENT)) ?: return null
      val modes = json.words(StyleKey.TEXT_INDENT_MODE)
      return Indent(length, "hanging" in modes, "each-line" in modes)
    }

    private fun tab(json: JsonValue): TabSize? {
      val written = json.member(StyleKey.TAB_SIZE)
      return (written as? JsonNumber)?.let { TabSize(spaces = it.value) }
        ?: Length.of(written)?.let { TabSize(length = it) }
    }

    private fun trim(json: JsonValue): BoxTrim? {
      val ends = json.member(StyleKey.TEXT_BOX_TRIM).stringOrNull() ?: return null
      val edges = json.member(StyleKey.TEXT_BOX_EDGE).stringOrNull()?.split(' ') ?: listOf("text", "text")
      return BoxTrim(
        isStart = ends != "trim-end",
        isEnd = ends != "trim-start",
        over = edges.first(),
        under = edges.last()
      )
    }

    private fun autospace(words: Set<String>): Autospace? {
      if (words.isEmpty()) {
        return null
      }
      val isAll = "normal" in words || "auto" in words || words == setOf("insert")
      return Autospace(isAll || "ideograph-alpha" in words, isAll || "ideograph-numeric" in words)
    }

    private fun fit(words: Set<String>): TextFit? {
      if (words.isEmpty()) {
        return null
      }
      val limit = words.firstNotNullOfOrNull { it.removeSuffix("%").takeIf { part -> part != it }?.toDoubleOrNull() }
      return TextFit("grow" in words, words.any { it.startsWith("per-line") }, limit?.let { it / PERCENT })
    }

    private const val PERCENT = 100.0
  }
}
