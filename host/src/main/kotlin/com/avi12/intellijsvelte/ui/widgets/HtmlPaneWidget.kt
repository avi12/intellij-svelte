package com.avi12.intellijsvelte.ui.widgets

import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.interaction.pointer.isPointerTarget
import com.avi12.intellijsvelte.wire.Field
import com.intellij.util.ui.HTMLEditorKitBuilder
import java.awt.Container
import java.awt.Dimension
import javax.swing.JEditorPane
import javax.swing.event.HyperlinkEvent
import javax.swing.plaf.TextUI
import javax.swing.text.View
import kotlin.math.ceil

/** Read-only formatted text that wraps to the width it is given, with links the app is told about. */
internal class HtmlPaneWidget(
  context: WidgetContext
) : Widget() {
  override val component = WrappingEditorPane()
  override val attributes: Map<String, AttributeSetter>
    get() =
      mapOf(Attribute.HTML to { component.text = it.stringOrNull().orEmpty() })

  init {
    component.addHyperlinkListener {
      val isActivated = it.eventType == HyperlinkEvent.EventType.ACTIVATED
      if (isActivated) {
        context.emit(EventName.LINK_CLICK, jsonObject(Field.HREF to it.description.orEmpty().toJson()))
      }
    }
  }
}

/**
 * An editor pane whose preferred height is that of its text at its current width. It asks for no width of its own,
 * so the layout around it decides the width and a long line never widens a tool window.
 */
internal class WrappingEditorPane : JEditorPane() {
  private var laidOutWidth = 0
  private var checkedSize = Dimension(-1, -1)

  init {
    editorKit = HTMLEditorKitBuilder().withWordWrapViewFactory().build()
    isEditable = false
    isOpaque = false
    putClientProperty(HONOR_DISPLAY_PROPERTIES, true)
  }

  override fun contains(
    x: Int,
    y: Int
  ): Boolean = isPointerTarget(x, y) && super.contains(x, y)

  override fun getPreferredSize(): Dimension {
    val margins = insets
    // A pane just added has no width yet. Measuring it at none would report one line for a frame, and what is under it
    // would jump up and back, so it measures at the width of the nearest container that has one
    val holder = generateSequence<Container>(this) { it.parent }.firstOrNull { it.width > 0 }
    val textWidth = ((holder?.width ?: 0) - margins.left - margins.right).coerceAtLeast(1)
    val root = (ui as TextUI).getRootView(this)
    root.setSize(textWidth.toFloat(), Int.MAX_VALUE.toFloat())
    val spanned = root.getPreferredSpan(View.Y_AXIS).toInt() + margins.top + margins.bottom
    // The kit keeps the height of the rows it laid out at another width, so a paragraph that wraps still reports one
    // row; the bottom of the last character is where the text really ends
    val lastCharacter = document.length - 1
    val isEmpty = lastCharacter < 0
    val laidOut =
      if (isEmpty) {
        0
      } else {
        runCatching { modelToView2D(lastCharacter) }.getOrNull()?.let { ceil(it.maxY).toInt() + margins.bottom } ?: 0
      }
    return Dimension(1, maxOf(spanned, laidOut))
  }

  override fun getMinimumSize(): Dimension = preferredSize

  // A new width wraps the text anew, so the height the layout was given no longer holds
  override fun setBounds(
    x: Int,
    y: Int,
    width: Int,
    height: Int
  ) {
    super.setBounds(x, y, width, height)
    val isRewrapped = width != laidOutWidth
    // A height measured at another width cuts the text; it is asked for again once per size it is given, so a layout
    // that cannot give it (a clamp) is not asked for ever
    val size = Dimension(width, height)
    val isCut = !isRewrapped && size != checkedSize && preferredSize.height != height
    val isStale = isRewrapped || isCut
    if (isStale) {
      laidOutWidth = width
      checkedSize = size
      revalidate()
    }
  }
}
