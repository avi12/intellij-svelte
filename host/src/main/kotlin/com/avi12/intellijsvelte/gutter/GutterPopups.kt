package com.avi12.intellijsvelte.gutter

import com.avi12.intellijsvelte.cosmetics.IconResolver
import com.intellij.openapi.actionSystem.AnActionEvent
import com.intellij.openapi.ui.popup.JBPopupFactory
import com.intellij.ui.awt.RelativePoint
import com.intellij.util.ui.ExtendableHTMLViewFactory
import com.intellij.util.ui.HTMLEditorKitBuilder
import com.intellij.util.ui.JBUI
import java.awt.event.MouseEvent
import javax.swing.JEditorPane

private const val PADDING = 8

/**
 * Shows [popup] under the pointer that clicked, or where the keyboard's focus is in the gutter. Its pictures are drawn
 * as the popup opens, never while the gutter paints.
 */
internal fun showGutterPopup(
  popup: GutterPopup,
  event: AnActionEvent
) {
  val icons = popup.images.map(IconResolver::fromWire)
  val pane =
    JEditorPane().apply {
      editorKit =
        HTMLEditorKitBuilder()
          .withWordWrapViewFactory()
          .withViewFactoryExtensions(
            ExtendableHTMLViewFactory.Extensions.icons { key ->
              key.toIntOrNull()?.let(icons::getOrNull)
            }
          ).build()
      isEditable = false
      border = JBUI.Borders.empty(PADDING)
      text = popup.html
    }
  val shown =
    JBPopupFactory
      .getInstance()
      .createComponentPopupBuilder(pane, pane)
      .setRequestFocus(true)
      .setCancelOnClickOutside(true)
      .createPopup()
  val mouseSpot = (event.inputEvent as? MouseEvent)?.let { RelativePoint(it) }
  mouseSpot?.let { shown.show(it) } ?: shown.showInBestPositionFor(event.dataContext)
}
