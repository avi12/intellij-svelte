package com.avi12.intellijsvelte.ui.widgets.overlay

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.ops.ChildEdit
import com.avi12.intellijsvelte.ui.style.Part
import com.avi12.intellijsvelte.ui.style.Style
import java.awt.BorderLayout
import java.awt.event.HierarchyEvent
import javax.swing.JPanel
import javax.swing.SwingUtilities

/**
 * An anchor (the first child) and the content (the second) of the IDE's popup, which opens beside the anchor while
 * `isOpen` is true.
 */
internal class PopupWidget(
  private val context: WidgetContext
) : Widget() {
  override val component = JPanel(BorderLayout()).apply { isOpaque = false }
  private val popup =
    AnchoredPopup(component) {
      backdrop.isOpen = false
      context.emit(EventName.CLOSE, JsonNull)
    }
  private val backdrop: WindowBackdrop = WindowBackdrop(component) { popup.content?.parent }
  private var isOpen = false

  init {
    // One that is open from the start waits for its anchor to be on screen
    component.addHierarchyListener {
      val isNowShown = it.changeFlags and HierarchyEvent.SHOWING_CHANGED.toLong() != 0L && component.isShowing
      if (isNowShown) {
        syncLater()
      }
    }
  }

  override val attributes: Map<String, AttributeSetter>
    get() =
      mapOf(
        Attribute.IS_OPEN to {
          isOpen = it.booleanOrNull() == true
          syncLater()
        },
        Attribute.PLACEMENT to { value ->
          val named = PopupPlacement.entries.firstOrNull { it.wireName == value.stringOrNull() }
          popup.placement = named ?: PopupPlacement.BOTTOM
        }
      )

  override fun childrenChanged(
    edits: List<ChildEdit<UiNode>>,
    children: List<UiNode>
  ) {
    component.removeAll()
    children.firstOrNull()?.let { component.add(it.component) }
    popup.content = children.getOrNull(1)?.component
    component.revalidate()
    syncLater()
  }

  override fun styleChanged(style: Style) {
    backdrop.color = style.part(Part.BACKDROP).backgroundColor
  }

  override fun dispose() {
    backdrop.isOpen = false
    popup.release()
  }

  // The commit that opens the popup is still filling and styling its content
  private fun syncLater() =
    SwingUtilities.invokeLater {
      backdrop.isOpen = isOpen && component.isShowing
      if (isOpen) {
        popup.open()
      } else {
        popup.close()
      }
    }
}
