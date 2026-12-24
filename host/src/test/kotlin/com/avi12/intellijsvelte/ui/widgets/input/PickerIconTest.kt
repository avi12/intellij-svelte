package com.avi12.intellijsvelte.ui.widgets.input

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.ui.OnUiThread
import com.avi12.intellijsvelte.ui.style.Style
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import java.awt.image.BufferedImage
import javax.swing.JButton
import javax.swing.JComboBox

private const val RED = 0xFFFF0000.toInt()
private const val WIDTH = 40
private const val HEIGHT = 20

@ExtendWith(OnUiThread::class)
class PickerIconTest {
  private val button = JButton().apply { setBounds(HEIGHT, 0, HEIGHT, HEIGHT) }
  private val box =
    JComboBox<String>().apply {
      removeAll()
      add(button)
    }
  private val icon = PickerIcon(box)

  private fun hasRed(): Boolean {
    val image = BufferedImage(WIDTH, HEIGHT, BufferedImage.TYPE_INT_ARGB)
    val pen = image.createGraphics()
    icon.paint(pen)
    pen.dispose()
    return RED in image.getRGB(0, 0, WIDTH, HEIGHT, null, 0, WIDTH).toSet()
  }

  private fun styled(json: String) = icon.apply(Style.parse(JsonReader(json).readDocument()))

  @Test
  fun `the arrow has the color of its style in place of the theme's`() {
    styled("""{"color":"#ff0000"}""")
    assertEquals(false to true, button.isVisible to hasRed())
  }

  @Test
  fun `display none takes the arrow away and no style brings the theme's back`() {
    styled("""{"color":"#ff0000","display":"none"}""")
    assertEquals(false to false, button.isVisible to hasRed())
    styled("{}")
    assertEquals(true to false, button.isVisible to hasRed())
  }
}
