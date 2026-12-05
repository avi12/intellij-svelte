package com.avi12.intellijsvelte.webview.page

import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.ui.popup.Balloon
import com.intellij.openapi.ui.popup.JBPopupFactory
import com.intellij.ui.awt.RelativePoint
import com.intellij.ui.components.JBLabel
import com.intellij.util.ui.JBUI
import com.intellij.util.ui.UIUtil
import org.cef.browser.CefBrowser
import org.cef.handler.CefDisplayHandlerAdapter
import java.awt.Point
import java.awt.Rectangle
import javax.swing.JComponent

private const val SIDE_PADDING = 8
private const val VERTICAL_PADDING = 4

/**
 * The embedded browser draws no tooltip, so a page's `title` is shown in a balloon that looks like the IDE's own,
 * under that element. The IDE's tooltip manager is not used: it hides a tooltip it did not make on every mouse move
 * over the browser, which then flashes.
 */
internal class PageTooltips(
  private val owner: JComponent
) : CefDisplayHandlerAdapter() {
  /** The titled element the pointer was last on, as the page reported it. */
  var anchor: Rectangle? = null

  private var shown: Pair<String, Rectangle>? = null
  private var balloon: Balloon? = null

  override fun onTooltip(
    browser: CefBrowser?,
    text: String?
  ): Boolean {
    ApplicationManager.getApplication().invokeLater { show(text.orEmpty()) }
    return true
  }

  private fun show(text: String) {
    val box = anchor
    val isNothingToShow = text.isBlank() || box == null || !owner.isShowing
    if (isNothingToShow) {
      hide()
      return
    }
    // The browser repeats the tooltip on every move over the element
    val isUp = shown == text to box && balloon?.isDisposed == false
    if (isUp) {
      return
    }
    hide()
    val label = JBLabel(text).apply { border = JBUI.Borders.empty(VERTICAL_PADDING, SIDE_PADDING) }
    val next =
      JBPopupFactory
        .getInstance()
        .createBalloonBuilder(label)
        .setFillColor(UIUtil.getToolTipBackground())
        .setBorderColor(JBUI.CurrentTheme.Tooltip.borderColor())
        .setAnimationCycle(0)
        .createBalloon()
    val below = Point(box.x + box.width / 2, box.y + box.height)
    next.show(RelativePoint(owner, below), Balloon.Position.below)
    shown = text to box
    balloon = next
  }

  private fun hide() {
    balloon?.hide()
    balloon = null
    shown = null
  }
}
