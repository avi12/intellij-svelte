package com.avi12.intellijsvelte.cosmetics

import com.intellij.ide.projectView.PresentationData
import com.intellij.ui.SimpleTextAttributes
import java.awt.Color

/** Writes [text] after the node's name, in grey unless a colour is given. A node with no name gets nothing. */
internal fun PresentationData.appendBadge(
  text: String,
  color: Color?
) {
  val name = presentableText ?: return
  if (coloredText.isEmpty()) {
    addText(name, SimpleTextAttributes.REGULAR_ATTRIBUTES)
  }
  val attributes = color?.let { SimpleTextAttributes(SimpleTextAttributes.STYLE_PLAIN, it) }
  addText(" $text", attributes ?: SimpleTextAttributes.GRAYED_ATTRIBUTES)
}
