package com.avi12.intellijsvelte.ui.paint.effects

import com.avi12.intellijsvelte.ui.OnUiThread
import com.avi12.intellijsvelte.ui.paint.RED
import com.avi12.intellijsvelte.ui.paint.WHITE
import com.avi12.intellijsvelte.ui.paint.dress
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import java.awt.Color
import java.awt.Graphics
import java.awt.Rectangle
import java.awt.image.BufferedImage
import javax.swing.JPanel
import javax.swing.JWindow
import javax.swing.RepaintManager

private const val SIDE = 40
private const val FAR_AWAY = -4_000
private const val HALF = """{"opacity": 0.5}"""

/**
 * Swing's double buffer is one picture that components share. A child that starts a buffer of its own inside a repaint
 * puts what another left there on the screen.
 */
@ExtendWith(OnUiThread::class)
class NestedBufferTest {
  private class Recorded(
    private val content: EffectsPanel
  ) : JPanel(null) {
    val picture = BufferedImage(SIDE, SIDE, BufferedImage.TYPE_INT_ARGB)

    init {
      background = Color.WHITE
      content.setBounds(0, 0, SIDE, SIDE)
      add(content)
    }

    override fun paintChildren(g: Graphics) {
      val pen = picture.createGraphics()
      pen.color = Color.WHITE
      pen.fillRect(0, 0, SIDE, SIDE)
      pen.clipRect(0, 0, SIDE, SIDE)
      super.paintChildren(pen)
      pen.dispose()
    }
  }

  /** Repaints [content] as the IDE does, in a window no one sees, and gives what it painted. */
  private fun repainted(content: EffectsPanel): BufferedImage {
    val recorded = Recorded(content)
    val window = JWindow()
    try {
      window.focusableWindowState = false
      window.contentPane = recorded
      window.setBounds(FAR_AWAY, FAR_AWAY, SIDE, SIDE)
      window.isVisible = true
      recorded.setSize(SIDE, SIDE)
      val repaints = RepaintManager.currentManager(recorded)
      repaints.markCompletelyDirty(recorded)
      repaints.paintDirtyRegions()
      return recorded.picture
    } finally {
      window.dispose()
    }
  }

  /** A red panel, and under it a see-through one holding [inside], which paints nothing. */
  private fun underRed(inside: JPanel?): BufferedImage {
    val content = EffectsPanel(null).apply { isOpaque = false }
    val filled = JPanel(null).apply { background = Color.RED }
    val clear = JPanel(null)
    filled.bounds = Rectangle(0, 0, SIDE, 10)
    clear.bounds = Rectangle(0, 20, SIDE, 10)
    content.add(clear)
    content.add(filled)
    dress(clear, HALF)
    clear.border = null
    inside?.let {
      it.setBounds(0, 0, SIDE, 10)
      clear.add(it)
    }
    return repainted(content)
  }

  @Test
  fun `an element shows nothing of the one painted before it`() {
    val picture = underRed(inside = null)
    assertEquals(listOf(RED, WHITE), listOf(picture.getRGB(5, 5), picture.getRGB(5, 25)))
  }

  @Test
  fun `what is inside an element shows nothing of it either`() {
    val picture = underRed(JPanel(null).apply { isOpaque = false })
    assertEquals(listOf(RED, WHITE), listOf(picture.getRGB(5, 5), picture.getRGB(5, 25)))
  }
}
