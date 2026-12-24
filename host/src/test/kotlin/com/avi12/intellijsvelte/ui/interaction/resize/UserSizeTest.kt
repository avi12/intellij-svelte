package com.avi12.intellijsvelte.ui.interaction.resize

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.ui.OnUiThread
import com.avi12.intellijsvelte.ui.style.Interaction
import com.avi12.intellijsvelte.ui.style.Resizing
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.widgets.layout.StyledPanel
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import java.awt.Color
import java.awt.Dimension
import java.awt.Point
import java.awt.image.BufferedImage
import javax.swing.JPanel

@ExtendWith(OnUiThread::class)
class UserSizeTest {
  private val from = Dimension(100, 80)

  private fun dragged(
    ways: Resizing,
    style: Style = Style(),
    moved: Point = Point(30, -20)
  ) = UserSize().dragged(from, moved, ways, style)

  @Test
  fun `the corner moves only the axes the style names`() {
    assertEquals(UserSize(130, 60), dragged(Resizing.BOTH))
    assertEquals(UserSize(130, null), dragged(Resizing.HORIZONTAL))
    assertEquals(UserSize(null, 60), dragged(Resizing.VERTICAL))
  }

  @Test
  fun `a drag stays within the minimum and the maximum`() {
    assertEquals(UserSize(110, 70), dragged(Resizing.BOTH, Style(maxWidth = 110, minHeight = 70)))
    assertEquals(16, dragged(Resizing.BOTH, moved = Point(-500, 0)).width)
  }

  @Test
  fun `a dragged size wins over the style's own on its axis`() {
    val written = JsonReader("""{"width":"50%","widthPercent":50,"height":40,"color":"#112233"}""").readDocument()
    val sized = Style.parse(UserSize(width = 90).over(written))
    assertEquals(listOf(90, 40, null), listOf(sized.width, sized.height, sized.widthPercent))
    assertEquals(Style.parse(written).color, sized.color)
    assertEquals(written, UserSize().over(written))
  }

  @Test
  fun `the grip lies over what is inside, while the user may resize`() {
    val panel = StyledPanel()
    panel.setSize(60, 60)
    val cover = JPanel().apply { background = Color.RED }
    panel.layout = null
    cover.setBounds(0, 0, 60, 60)
    panel.add(cover)

    fun isMarked(): Boolean {
      val image = BufferedImage(60, 60, BufferedImage.TYPE_INT_ARGB)
      panel.paint(image.createGraphics())
      return (45 until 60).any { x -> (45 until 60).any { y -> image.getRGB(x, y) != Color.RED.rgb } }
    }
    assertFalse(isMarked())
    Resizers.apply(panel, Style(interaction = Interaction(resizing = Resizing.BOTH))) {}
    assertTrue(isMarked() && Resizers.isResizable(panel))
    Resizers.apply(panel, Style()) {}
    assertFalse(isMarked())
  }
}
