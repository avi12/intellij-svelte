package com.avi12.intellijsvelte.embeds

import com.avi12.intellijsvelte.ui.style.cursor.CursorKind
import com.avi12.intellijsvelte.ui.style.cursor.Cursors
import com.intellij.openapi.editor.Inlay
import java.awt.BorderLayout
import javax.swing.JComponent
import javax.swing.JPanel
import javax.swing.SwingUtilities

/**
 * What an embed shows, kept as tall as its content: the editor sizes a block once, so whenever the layout below
 * changes, the block that holds this panel is given the new height and the editor is told to make room for it.
 */
internal class EmbedPanel(
  content: JComponent
) : JPanel(BorderLayout()) {
  private var inlay: Inlay<*>? = null
  private var isSyncQueued = false

  init {
    isOpaque = false
    add(content, BorderLayout.CENTER)
    // The editor around an embed has the text cursor, which every part without its own would show
    Cursors.apply(this, CursorKind.DEFAULT)
  }

  fun follow(block: Inlay<*>) {
    inlay = block
    queueSync()
  }

  override fun invalidate() {
    super.invalidate()
    queueSync()
  }

  private fun queueSync() {
    if (isSyncQueued) {
      return
    }
    isSyncQueued = true
    SwingUtilities.invokeLater {
      isSyncQueued = false
      sync()
    }
  }

  private fun sync() {
    val holder = parent ?: return
    val height = preferredSize.height
    val isSized = holder.height == height
    if (isSized) {
      return
    }
    holder.setSize(holder.width, height)
    holder.revalidate()
    inlay?.update()
  }
}
