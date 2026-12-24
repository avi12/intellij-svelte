package com.avi12.intellijsvelte.ui.paint.space

import com.avi12.intellijsvelte.ui.paint.BLUE
import com.avi12.intellijsvelte.ui.paint.GREEN
import com.avi12.intellijsvelte.ui.paint.WHITE
import com.avi12.intellijsvelte.ui.paint.dress
import com.avi12.intellijsvelte.ui.paint.effects.EffectsPanel
import com.avi12.intellijsvelte.ui.paint.painted
import com.avi12.intellijsvelte.ui.paint.pictureOf
import com.avi12.intellijsvelte.ui.paint.whitePanel
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.awt.image.BufferedImage
import javax.swing.JPanel

private fun turn(
  axis: String,
  degrees: Int
): String {
  val (x, y) = (1 to 0).takeIf { axis == "x" } ?: (0 to 1)
  return """{"kind":"rotate3d","x":$x,"y":$y,"z":0,"degrees":$degrees}"""
}

class SpaceTest {
  private fun green(transform: String) = painted("""{"backgroundColor":"#00ff00",$transform}""")

  @Test
  fun `a turn out of the plane narrows the element, and stays affine without a perspective`() {
    assertNotNull(Matrix4.rotation(0.0, 1.0, 0.0, 60.0).flat())
    val image = green(""""transform":[${turn("y", 60)}]""")
    assertEquals(GREEN, image.getRGB(16, 20))
    assertEquals(WHITE, image.getRGB(13, 20))
    assertEquals(GREEN, image.getRGB(20, 11))
  }

  @Test
  fun `in perspective the near side is larger than the far one`() {
    val eye = """{"kind":"perspective","length":30}"""
    val image = green(""""transform":[$eye,${turn("y", 60)}]""")

    fun height(x: Int) = (0 until 40).count { image.getRGB(x, it) == GREEN }
    val columns = (0 until 40).filter { height(it) > 0 }
    // The left side comes nearer when it turns this way
    assertTrue(height(columns.first() + 1) > height(columns.last() - 1) + 4, columns.map(::height).toString())
    assertNull((Matrix4.perspective(30.0) * Matrix4.rotation(0.0, 1.0, 0.0, 60.0)).flat())
  }

  @Test
  fun `an element turned away hides its back when it is asked to`() {
    assertTrue(Matrix4.rotation(0.0, 1.0, 0.0, 180.0).isTurnedAway)
    assertFalse(Matrix4.scale(-1.0, 1.0, 1.0).isTurnedAway)
    val turned = """"transform":[${turn("x", 180)}]"""
    assertEquals(GREEN, green(turned).getRGB(20, 20))
    assertEquals(WHITE, green("""$turned,"backfaceVisibility":"hidden"""").getRGB(20, 20))
  }

  // A card with two faces, the back one turned already
  private fun card(degrees: Int): BufferedImage {
    val panel = whitePanel()
    val card = EffectsPanel(null).apply { setBounds(10, 10, 20, 20) }
    val front = JPanel(null).apply { setBounds(0, 0, 20, 20) }
    val back = JPanel(null).apply { setBounds(0, 0, 20, 20) }
    panel.add(card)
    card.add(front)
    card.add(back)
    dress(card, """{"transformStyle":"preserve-3d","transform":[${turn("y", degrees)}]}""")
    dress(front, """{"backgroundColor":"#00ff00","backfaceVisibility":"hidden","transform":[${turn("y", 0)}]}""")
    dress(back, """{"backgroundColor":"#0000ff","backfaceVisibility":"hidden","transform":[${turn("y", 180)}]}""")
    return pictureOf(panel)
  }

  @Test
  fun `the faces of a card turn with it`() {
    assertEquals(GREEN, card(0).getRGB(20, 20))
    assertEquals(BLUE, card(180).getRGB(20, 20))
  }

  @Test
  fun `the origin and the shares of a transform are measured in the box it names`() {
    val half = """{"kind":"translate","x":{"amount":0.5,"isShare":true},"y":{"amount":0,"isShare":false}}"""
    val padded = """"borderWidth":0,"paddingLeft":10,"transform":[$half]"""
    assertEquals(WHITE, green(padded).getRGB(15, 20))
    assertEquals(GREEN, green("""$padded,"transformBox":"content-box"""").getRGB(16, 20))
  }
}
