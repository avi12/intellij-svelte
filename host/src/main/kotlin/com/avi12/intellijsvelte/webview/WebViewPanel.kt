package com.avi12.intellijsvelte.webview

import com.avi12.intellijsvelte.ui.style.cursor.CursorKind
import com.avi12.intellijsvelte.ui.style.cursor.Cursors
import com.intellij.ui.components.JBLabel
import com.intellij.util.ui.JBUI
import java.awt.BorderLayout
import java.awt.Dimension
import javax.swing.JComponent
import javax.swing.JPanel
import javax.swing.SwingConstants

/** Where a web view sits: the browser, or a note saying why there is none; as tall as its page said, or [DEFAULT_HEIGHT]. */
internal class WebViewPanel : JPanel(BorderLayout()) {
  init {
    Cursors.apply(this, CursorKind.DEFAULT)
  }

  var contentHeight: Int? = null
    set(value) {
      field = value
      revalidate()
    }

  /** How wide the page is, while the view follows it. */
  var contentWidth: Int? = null
    set(value) {
      field = value
      revalidate()
    }

  override fun getPreferredSize(): Dimension =
    Dimension(
      contentWidth?.let(JBUI::scale) ?: super.getPreferredSize().width,
      JBUI.scale(contentHeight ?: DEFAULT_HEIGHT)
    )

  override fun getMinimumSize(): Dimension = Dimension(0, 0)

  fun show(content: JComponent) {
    removeAll()
    add(content, BorderLayout.CENTER)
    Cursors.apply(this, CursorKind.DEFAULT)
    revalidate()
    repaint()
  }

  fun showNote(text: String) {
    val note = JBLabel("<html>$text</html>", SwingConstants.CENTER)
    note.border = JBUI.Borders.empty(PADDING)
    show(note)
  }

  private companion object {
    const val DEFAULT_HEIGHT = 240
    const val PADDING = 8
  }
}
