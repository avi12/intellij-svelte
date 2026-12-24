package com.avi12.intellijsvelte.ui.widgets.input

import com.avi12.intellijsvelte.ui.interaction.scroll.ScrollArea
import com.avi12.intellijsvelte.ui.layout.HeightForWidth
import com.avi12.intellijsvelte.ui.layout.textHeightAt
import com.avi12.intellijsvelte.ui.style.fields.isContentSized
import com.intellij.ui.components.JBTextArea
import java.awt.Dimension
import java.awt.Insets

private const val CARET_WIDTH = 2

/** The scroll pane of a text area, which `field-sizing: content` makes as large as the text, or as the placeholder. */
internal class TextAreaPane(
  private val area: JBTextArea
) : ScrollArea(area),
  HeightForWidth {
  override fun getPreferredSize(): Dimension {
    val natural = super.getPreferredSize()
    // The superclass asks while it is still being built
    val isSizedByText = !isPreferredSizeSet && viewport?.view?.let { area.isContentSized } == true
    if (!isSizedByText) {
      return natural
    }
    val metrics = area.getFontMetrics(area.font)
    val shown = area.text.ifEmpty { area.emptyText.text }
    val longest = shown.lines().maxOf(metrics::stringWidth) + CARET_WIDTH
    val width = longest + sidesOf(insets) + sidesOf(area.insets)
    return Dimension(width, heightAt(width))
  }

  override fun heightAt(width: Int): Int {
    if (!area.isContentSized) {
      return preferredSize.height
    }
    return area.textHeightAt(width - sidesOf(insets)) + insets.top + insets.bottom
  }

  private fun sidesOf(edge: Insets) = edge.left + edge.right
}
