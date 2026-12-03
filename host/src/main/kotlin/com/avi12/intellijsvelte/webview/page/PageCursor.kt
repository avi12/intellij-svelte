package com.avi12.intellijsvelte.webview.page

import com.intellij.openapi.application.ApplicationManager
import org.cef.browser.CefBrowser
import org.cef.handler.CefDisplayHandlerAdapter
import java.awt.Cursor
import javax.swing.JComponent

/**
 * Shows the cursor a page asks for. The out-of-process browser reports it to the display handler, where the IDE
 * does not apply it, so without this the arrow stays over every button and link.
 */
internal class PageCursor(
  private val owner: JComponent
) : CefDisplayHandlerAdapter() {
  override fun onCursorChange(
    browser: CefBrowser?,
    cursorType: Int
  ): Boolean {
    ApplicationManager.getApplication().invokeLater {
      // The browser also has cursors AWT has no number for
      val isPredefined = cursorType in Cursor.DEFAULT_CURSOR..Cursor.MOVE_CURSOR
      val shownType = cursorType.takeIf { isPredefined } ?: Cursor.DEFAULT_CURSOR
      val cursor = Cursor.getPredefinedCursor(shownType)
      owner.cursor = cursor
      browser?.uiComponent?.cursor = cursor
    }
    return true
  }
}
