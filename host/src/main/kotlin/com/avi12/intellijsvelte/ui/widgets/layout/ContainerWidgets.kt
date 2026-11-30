package com.avi12.intellijsvelte.ui.widgets.layout

import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.ops.ChildEdit
import com.avi12.intellijsvelte.ui.paint.ScrollbarLook
import com.avi12.intellijsvelte.ui.paint.ScrollbarPainter
import com.avi12.intellijsvelte.ui.style.Style
import com.intellij.ui.JBSplitter
import com.intellij.ui.components.JBScrollPane

internal class ScrollPaneWidget : Widget() {
  override val component = JBScrollPane()
  override val attributes: Map<String, AttributeSetter> = emptyMap()

  override fun styleChanged(style: Style) = ScrollbarPainter.apply(component, ScrollbarLook.from(style))

  override fun childrenChanged(
    edits: List<ChildEdit<UiNode>>,
    children: List<UiNode>
  ) {
    component.setViewportView(children.firstOrNull()?.component)
  }
}

internal class SplitterWidget : Widget() {
  override val component = JBSplitter(false, DEFAULT_PROPORTION)
  override val attributes: Map<String, AttributeSetter> =
    mapOf(
      Attribute.IS_VERTICAL to { component.orientation = it.booleanOrNull() ?: false },
      Attribute.PROPORTION to { component.proportion = it.doubleOrNull()?.toFloat() ?: DEFAULT_PROPORTION }
    )

  override fun childrenChanged(
    edits: List<ChildEdit<UiNode>>,
    children: List<UiNode>
  ) {
    component.firstComponent = children.getOrNull(0)?.component
    component.secondComponent = children.getOrNull(1)?.component
  }

  private companion object {
    const val DEFAULT_PROPORTION = 0.5f
  }
}
