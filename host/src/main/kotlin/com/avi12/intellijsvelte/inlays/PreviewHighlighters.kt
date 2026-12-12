package com.avi12.intellijsvelte.inlays

import com.avi12.intellijsvelte.decorations.HostGutterIcon
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.editor.ex.MarkupModelEx
import com.intellij.openapi.editor.markup.HighlighterLayer
import com.intellij.openapi.editor.markup.HighlighterTargetArea
import com.intellij.openapi.editor.markup.RangeHighlighter
import com.intellij.openapi.util.Key

/** The ranges of the app's previews in one editor's own markup, which the controller replaces as answers arrive. */
internal object PreviewHighlighters {
  private val RANGE = Key.create<PreviewRange>("intellij-svelte.previewRange")

  /** Replaces the previews' highlighters of [editor] with [ranges]. UI thread. */
  fun show(
    editor: Editor,
    ranges: List<PreviewRange>
  ) {
    if (editor.isDisposed) {
      return
    }
    val markup = editor.markupModel
    markup.allHighlighters.filter { it.getUserData(RANGE) != null }.forEach(RangeHighlighter::dispose)
    val length = editor.document.textLength
    ranges.filter { it.end <= length }.forEach { range ->
      val style = range.style
      val layer = style?.layer ?: HighlighterLayer.ADDITIONAL_SYNTAX
      markup
        .addRangeHighlighter(range.start, range.end, layer, style?.attributes, HighlighterTargetArea.EXACT_RANGE)
        .apply {
          putUserData(RANGE, range)
          errorStripeTooltip = range.hover ?: style?.tooltip
          lineMarkerRenderer = style?.gutterRenderer(this)
          gutterIconRenderer = style?.gutterIcon?.let { HostGutterIcon(it, range.hover ?: style.tooltip, null) }
        }
    }
  }

  /** The hover of the preview whose range holds [offset] in [editor], or null. */
  fun hoverAt(
    editor: Editor,
    offset: Int
  ): String? {
    val markup = editor.markupModel as? MarkupModelEx ?: return null
    var hover: String? = null
    markup.processRangeHighlightersOverlappingWith(offset, offset + 1) {
      hover = it.getUserData(RANGE)?.hover
      hover == null
    }
    return hover
  }
}
