package com.avi12.intellijsvelte.ui.widgets.layout

import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.ops.ChildEdit
import com.avi12.intellijsvelte.ui.paint.ScrollbarLook
import com.avi12.intellijsvelte.ui.paint.ScrollbarPainter
import com.avi12.intellijsvelte.ui.style.SizedByStyle
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.bounded
import com.avi12.intellijsvelte.ui.style.resized
import com.intellij.ui.JBSplitter
import com.intellij.ui.components.JBScrollPane
import java.awt.Dimension
import javax.swing.JComponent
import javax.swing.ScrollPaneConstants

internal class ScrollPaneWidget : Widget() {
  override val component = StyledScrollPane()
  private val follower = EndFollower(component.verticalScrollBar.model)
  private var content: JComponent? = null
  private var isWidthFitted = false

  override val attributes: Map<String, AttributeSetter>
    get() =
      mapOf(
        Attribute.HORIZONTAL_SCROLL_BAR_POLICY to {
          isWidthFitted = it.stringOrNull() == NEVER
          component.horizontalScrollBarPolicy =
            ScrollPaneConstants.HORIZONTAL_SCROLLBAR_NEVER.takeIf { isWidthFitted }
              ?: ScrollPaneConstants.HORIZONTAL_SCROLLBAR_AS_NEEDED
          show()
        },
        Attribute.IS_STICKING_TO_END to {
          val isFollowing = it.booleanOrNull() == true
          if (isFollowing) {
            follower.start()
          } else {
            follower.stop()
          }
        }
      )

  override fun styleChanged(style: Style) = ScrollbarPainter.apply(component, ScrollbarLook.from(style))

  override fun childrenChanged(
    edits: List<ChildEdit<UiNode>>,
    children: List<UiNode>
  ) {
    content = children.firstOrNull()?.component
    show()
  }

  private fun show() {
    val view =
      content?.let { child ->
        FittedWidthView(child).takeIf { isWidthFitted } ?: child
      }
    component.setViewportView(view)
  }

  private companion object {
    const val NEVER = "never"
  }
}

internal class SplitterWidget : Widget() {
  override val component = JBSplitter(false, DEFAULT_PROPORTION)
  override val attributes: Map<String, AttributeSetter>
    get() =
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

/** A scroll pane a stylesheet can hold within a `max-height`, past which it scrolls. */
internal class StyledScrollPane :
  JBScrollPane(),
  SizedByStyle {
  private var sizes: Style? = null

  override fun sizeBy(style: Style) {
    sizes = style
    revalidate()
  }

  override fun naturalSize(): Dimension = super.getPreferredSize()

  override fun naturalMinimum(): Dimension = super.getMinimumSize()

  override fun getPreferredSize(): Dimension = bounded(super.getPreferredSize(), sizes)

  override fun getMinimumSize(): Dimension {
    val natural = super.getMinimumSize()
    return resized(natural, sizes?.minWidth, sizes?.minHeight) ?: natural
  }
}
