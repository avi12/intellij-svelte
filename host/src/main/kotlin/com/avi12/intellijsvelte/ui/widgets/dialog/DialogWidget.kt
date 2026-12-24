package com.avi12.intellijsvelte.ui.widgets.dialog

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.projects.projectOfCall
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.ops.ChildEdit
import com.avi12.intellijsvelte.ui.style.Part
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.widgets.overlay.WindowBackdrop
import com.intellij.openapi.project.Project
import java.awt.Dimension
import javax.swing.JComponent
import javax.swing.JPanel
import javax.swing.SwingUtilities

/**
 * A modal dialog of the IDE with the app's content (the first child) while `isOpen` is true. OK and Cancel report as
 * `ok` and `cancel`; an `error` says why OK must wait, and the dialog shows it under the content.
 */
internal class DialogWidget(
  private val context: WidgetContext
) : Widget() {
  // The content is shown in the dialog, never here: this only stands where the element sits in the tree
  override val component: JComponent =
    JPanel().apply {
      isOpaque = false
      preferredSize = Dimension(0, 0)
    }

  private val backdrop = WindowBackdrop(component)
  private var dialog: HostDialog? = null
  private var content: JComponent? = null
  private var isOpen = false
  private var title = ""
  private var okText: String? = null
  private var cancelText: String? = null
  private var error: String? = null
  private var isDisposed = false

  override val attributes: Map<String, AttributeSetter>
    get() =
      mapOf(
        Attribute.IS_OPEN to {
          isOpen = it.booleanOrNull() == true
          syncLater()
        },
        Attribute.TITLE to {
          title = it.stringOrNull().orEmpty()
          syncLater()
        },
        Attribute.OK_TEXT to {
          okText = it.stringOrNull()
          syncLater()
        },
        Attribute.CANCEL_TEXT to {
          cancelText = it.stringOrNull()
          syncLater()
        },
        Attribute.ERROR to {
          error = it.stringOrNull()?.takeIf(String::isNotEmpty)
          syncLater()
        }
      )

  override fun childrenChanged(
    edits: List<ChildEdit<UiNode>>,
    children: List<UiNode>
  ) {
    content = children.firstOrNull()?.component
    syncLater()
  }

  override fun styleChanged(style: Style) {
    backdrop.color = style.part(Part.BACKDROP).backgroundColor
  }

  override fun dispose() {
    isDisposed = true
    dialog?.closeByApp()
    backdrop.isOpen = false
  }

  // The commit that opens the dialog is still filling and styling its content
  private fun syncLater() = SwingUtilities.invokeLater(::sync)

  private fun sync() {
    val shown = dialog
    val isWanted = isOpen && content != null && !isDisposed
    when {
      !isWanted -> shown?.closeByApp()
      shown == null -> open()
      else -> update(shown)
    }
  }

  private fun open() {
    val body = content ?: return
    val opened =
      HostDialog(owner(), body, ::finished) {
        dialog = null
        backdrop.isOpen = false
      }
    dialog = opened
    update(opened)
    backdrop.isOpen = true
    opened.show()
  }

  // A wizard's page runs in the default project, which has no window: its dialog belongs to the one the page is in
  private fun owner(): Project? = context.project.takeUnless { it.isDefault } ?: projectOfCall(listOf(component))

  private fun update(shown: HostDialog) {
    shown.setTexts(title, okText, cancelText)
    shown.error = error
  }

  private fun finished(result: DialogResult) {
    val event =
      when (result) {
        DialogResult.OK -> EventName.OK
        DialogResult.CANCEL -> EventName.CANCEL
      }
    context.emit(event, JsonNull)
  }
}
