package com.avi12.intellijsvelte.surface

import com.avi12.intellijsvelte.ui.paint.effects.EffectsPanel
import com.avi12.intellijsvelte.ui.style.cursor.CursorKind
import com.avi12.intellijsvelte.ui.style.cursor.Cursors
import com.intellij.ui.components.JBLabel
import com.intellij.ui.components.JBScrollPane
import com.intellij.ui.components.JBTextArea
import com.intellij.util.ui.JBUI
import java.awt.BorderLayout
import javax.swing.JComponent
import javax.swing.SwingConstants

/** What one surface shows: the app's content, a note while there is none yet, or why the app stopped. */
internal class SurfaceView {
  val component: JComponent = EffectsPanel(BorderLayout())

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
    val isShown = component.components.singleOrNull() === content
    if (isShown) {
      return
    }
    component.removeAll()
    component.add(content, BorderLayout.CENTER)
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
