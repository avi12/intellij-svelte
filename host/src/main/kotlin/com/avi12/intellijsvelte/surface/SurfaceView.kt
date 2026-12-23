package com.avi12.intellijsvelte.surface

import com.avi12.intellijsvelte.ui.layout.position.surface.SurfacePanel
import com.avi12.intellijsvelte.ui.style.cursor.CursorKind
import com.avi12.intellijsvelte.ui.style.cursor.Cursors
import com.intellij.ui.components.JBLabel
import com.intellij.ui.components.JBScrollPane
import com.intellij.ui.components.JBTextArea
import com.intellij.util.ui.JBUI
import javax.swing.JComponent
import javax.swing.SwingConstants

/** What one surface shows: the app's content, a note while there is none yet, or why the app stopped. */
internal class SurfaceView {
  private val panel = SurfacePanel()
  val component: JComponent = panel

  init {
    showContent(null)
  }

  fun showContent(content: JComponent?) = show(content ?: JBLabel(STARTING_TEXT, SwingConstants.CENTER))

  fun showFailure(reason: String) {
    val text = JBTextArea(reason)
    text.isEditable = false
    text.lineWrap = true
    text.wrapStyleWord = true
    text.border = JBUI.Borders.empty(PADDING)
    show(JBScrollPane(text))
  }

  private fun show(content: JComponent) {
    // Taking out what is already shown, to put it back, would take the focus from whatever in it has it
    val isShown = panel.content === content
    if (isShown) {
      return
    }
    panel.content = content
    // Where an editor embeds this, its text cursor would reach every part that has none of its own
    Cursors.apply(component, CursorKind.DEFAULT)
    component.revalidate()
    component.repaint()
  }

  private companion object {
    const val STARTING_TEXT = "Starting…"
    const val PADDING = 8
  }
}
