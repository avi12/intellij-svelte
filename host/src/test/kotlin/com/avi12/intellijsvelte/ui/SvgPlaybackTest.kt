package com.avi12.intellijsvelte.ui

import com.avi12.intellijsvelte.ui.widgets.SvgPlayback
import org.junit.jupiter.api.Assertions.assertNotEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import java.awt.image.BufferedImage
import javax.swing.JPanel

private const val SIDE = 20

private const val FADING =
  """<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20" fill="#f00">""" +
    """<animate attributeName="opacity" from="0" to="1" dur="1s" fill="freeze"/></rect></svg>"""

private const val STILL =
  """<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20"/></svg>"""

class SvgPlaybackTest {
  @Test
  fun `draws the picture as it is at the moment asked`() {
    var clock = 0L
    val playback = SvgPlayback.of(JPanel(), FADING) { clock } ?: error("not animated")

    fun alpha(): Int {
      val image = BufferedImage(SIDE, SIDE, BufferedImage.TYPE_INT_ARGB)
      val graphics = image.createGraphics()
      playback.paint(graphics, SIDE.toFloat(), SIDE.toFloat())
      graphics.dispose()
      return image.getRGB(SIDE / 2, SIDE / 2) ushr 24
    }

    val atStart = alpha()
    clock = 900
    assertNotEquals(atStart, alpha())
  }

  @Test
  fun `plays nothing for a still picture`() {
    assertNull(SvgPlayback.of(JPanel(), STILL))
  }
}
