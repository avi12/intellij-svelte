package com.avi12.intellijsvelte.decorations

import com.avi12.intellijsvelte.gutter.GutterMark
import com.avi12.intellijsvelte.gutter.GutterPlace
import com.avi12.intellijsvelte.gutter.GutterSpot
import com.avi12.intellijsvelte.gutter.HostGutterIcon
import com.avi12.intellijsvelte.gutter.gutterIconOf
import com.avi12.intellijsvelte.ide.appearance.IdeAppearance
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.workspace.ThemeColor
import com.avi12.intellijsvelte.workspace.currentColor
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.editor.colors.ColorKey
import com.intellij.openapi.editor.colors.EditorColors
import com.intellij.openapi.editor.colors.TextAttributesKey
import com.intellij.openapi.editor.markup.HighlighterLayer
import com.intellij.openapi.editor.markup.LineMarkerRenderer
import com.intellij.openapi.editor.markup.RangeHighlighter
import com.intellij.openapi.editor.markup.TextAttributes
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.project.Project
import com.intellij.ui.JBColor
import com.intellij.util.ui.JBUI
import java.awt.Color
import java.awt.Graphics
import java.awt.Rectangle
import javax.swing.Icon
import javax.swing.UIManager

private const val STRIPE_WIDTH = 3

private val LAYERS =
  mapOf(
    "caretRow" to HighlighterLayer.CARET_ROW,
    "syntax" to HighlighterLayer.SYNTAX,
    "additionalSyntax" to HighlighterLayer.ADDITIONAL_SYNTAX,
    "selection" to HighlighterLayer.SELECTION,
    "warning" to HighlighterLayer.WARNING,
    "error" to HighlighterLayer.ERROR,
    "last" to HighlighterLayer.LAST
  )

/** A stripe down the gutter beside the marked lines. */
private class GutterStripe(
  private val color: Color,
  private val highlighter: RangeHighlighter
) : LineMarkerRenderer {
  override fun paint(
    editor: Editor,
    graphics: Graphics,
    area: Rectangle
  ) {
    val text =
      Extent(
        editor.visualLineToY(editor.offsetToVisualLine(highlighter.startOffset, false)),
        editor.visualLineToY(editor.offsetToVisualLine(highlighter.endOffset, false)) + editor.lineHeight
      )
    val stripe = stripeExtent(Extent(area.y, area.y + area.height), text) ?: return
    graphics.color = color
    graphics.fillRect(area.x, stripe.top, JBUI.scale(STRIPE_WIDTH), stripe.height)
  }
}

/** A colour of the current theme by name: a `readThemeColors` key, an editor colour, a text style's background or a UI colour. */
private fun themeColor(name: String): Color? {
  val scheme = IdeAppearance.scheme
  val key = ThemeColor.entries.firstOrNull { it.key == name }
  return key?.let { currentColor(it, scheme) }
    ?: scheme.getColor(ColorKey.find(name))
    ?: scheme.getAttributes(TextAttributesKey.find(name))?.backgroundColor
    ?: UIManager.getColor(name)
}

/** What a colour expression resolves against now: the IDE's light or dark side and its colours by name. */
internal fun currentContext() = ColorContext(IdeAppearance.isDark, ::themeColor)

/**
 * The colour [value] spells, as one that is worked out again each time it is painted, so a highlighter follows the
 * theme when the user switches it. A colour that cannot be worked out now is an error here, not a missing paint later.
 */
internal fun colorOf(value: JsonValue): Color? {
  val text = value.stringOrNull() ?: return null
  val expression =
    try {
      ColorExpression.parse(text)
    } catch (error: IllegalArgumentException) {
      ColorReport.failed(text, error.message.orEmpty())
      throw error
    }
  val isUnknownColor = expression.resolve(currentContext()) == null
  if (isUnknownColor) {
    ColorReport.failed(text, "a name in it is not a colour of the theme")
    error("'$text' is not a colour of the theme")
  }
  return JBColor.lazy {
    val color = expression.resolve(currentContext())
    ColorReport.resolved(
      ColorOutcome(
        expression = text,
        color = color,
        isDark = IdeAppearance.isDark,
        schemeName = IdeAppearance.scheme.name,
        background = themeColor("background"),
        accent = themeColor("accent")
      )
    )
    color ?: Color.GRAY
  }
}

/** How a set of highlighters looks, read from the app's `style`; with none, like the editor's search results. */
internal class HighlighterStyle(
  style: JsonValue,
  private val isSearchLookWhenUnstyled: Boolean = true
) {
  private val background = colorOf(style.member(Field.BACKGROUND))
  private val gutterColor = colorOf(style.member(Field.GUTTER_COLOR))
  private val stripe = colorOf(style.member(Field.STRIPE_COLOR))

  val tooltip: String? = style.member(Field.TOOLTIP).stringOrNull()

  /** The gutter icon, with the icon drawn once here rather than at every paint. */
  private val gutter: Pair<GutterMark, Icon>? =
    GutterMark.parse(style.member(Field.GUTTER))?.let { mark -> gutterIconOf(mark.icon)?.let { mark to it } }

  val layer: Int = LAYERS[style.member(Field.LAYER).stringOrNull()] ?: HighlighterLayer.ADDITIONAL_SYNTAX

  val attributes: TextAttributes?
    get() {
      val isUnstyled = background == null && gutterColor == null && stripe == null && gutter == null
      val isMet = isUnstyled && !isSearchLookWhenUnstyled
      if (isMet) {
        return null
      }
      if (isUnstyled) {
        return IdeAppearance.scheme.getAttributes(EditorColors.TEXT_SEARCH_RESULT_ATTRIBUTES)
      }
      val hasNoTextAttributes = background == null && stripe == null
      if (hasNoTextAttributes) {
        return null
      }
      return TextAttributes().apply {
        backgroundColor = background
        errorStripeColor = stripe
      }
    }

  fun gutterRenderer(highlighter: RangeHighlighter): LineMarkerRenderer? =
    gutterColor?.let { GutterStripe(it, highlighter) }

  /** The gutter icon beside [highlighter], with [tooltip] in place of its own when given; none without an icon. */
  fun gutterIcon(
    highlighter: RangeHighlighter,
    project: Project?,
    tooltip: String? = null
  ): HostGutterIcon? {
    val (mark, icon) = gutter ?: return null
    val place = GutterPlace(project) { spotOf(highlighter) }
    return HostGutterIcon(tooltip?.let { mark.copy(tooltip = it) } ?: mark, icon, place)
  }
}

/** The file, line and offset a highlighter starts at, for a click on its gutter icon; none once it is gone. */
private fun spotOf(highlighter: RangeHighlighter): GutterSpot? {
  val isGone = !highlighter.isValid
  if (isGone) {
    return null
  }
  val document = highlighter.document
  val file = FileDocumentManager.getInstance().getFile(document) ?: return null
  val offset = highlighter.startOffset
  return GutterSpot(file.path, document.getLineNumber(offset), offset)
}
