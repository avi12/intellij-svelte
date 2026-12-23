package com.avi12.intellijsvelte.ui.layout.position

import com.avi12.intellijsvelte.ui.layout.box
import com.avi12.intellijsvelte.ui.layout.laidOut
import com.avi12.intellijsvelte.ui.style.position.AnchorNames
import com.avi12.intellijsvelte.ui.style.position.DefaultAnchor
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.awt.Rectangle

class AnchorTest {
  // An anchor of 40 by 20 pixels at (80, 40) in a panel of 200 by 100, and a tip of 20 by 10 placed by it
  private fun tip(
    style: String,
    anchorX: Int = 80,
    anchorY: Int = 40,
    name: String = "--a"
  ): Rectangle {
    val anchor = box(40, 20)
    anchor.anchorNames = AnchorNames(listOf(name))
    val panel =
      laidOut(
        "",
        anchor to """"position":"absolute","left":$anchorX,"top":$anchorY""",
        box(20, 10) to """"position":"absolute",$style"""
      )
    return panel.at(200, 100)[1]
  }

  private fun area(
    down: String,
    across: String,
    more: String = ""
  ) = """"positionAnchor":"--a","positionArea":["$down","$across"]$more"""

  @Test
  fun `an area is beside the anchor`() {
    assertEquals(Rectangle(90, 30, 20, 10), tip(area("start", "span-all")))
    assertEquals(Rectangle(90, 60, 20, 10), tip(area("end", "center")))
    assertEquals(Rectangle(80, 60, 20, 10), tip(area("end", "span-right")))
    assertEquals(Rectangle(100, 60, 20, 10), tip(area("end", "span-left")))
    assertEquals(Rectangle(60, 45, 20, 10), tip(area("center", "left")))
    assertEquals(Rectangle(90, 62, 20, 10), tip(area("end", "center", ""","marginTop":2""")))
  }

  @Test
  fun `an element with no room beside its anchor stays in its block`() {
    assertEquals(180, tip(area("end", "span-all"), anchorX = 175).x)
  }

  @Test
  fun `insets are measured on the sides of an anchor`() {
    assertEquals(
      Rectangle(80, 64, 20, 10),
      tip(""""left":"anchor(--a left)","top":"calc(1 * anchor(--a bottom) + 1 * 4px)"""")
    )
    assertEquals(
      Rectangle(80, 30, 40, 10),
      tip(""""positionAnchor":"--a","left":"anchor(inside)","right":"anchor(inside)","bottom":"anchor(outside)"""")
    )
    assertEquals(7, tip(""""left":"anchor(--missing left, 7px)"""").x)
    assertEquals(90, tip(""""left":"anchor(--a 25%)"""").x)
  }

  @Test
  fun `sizes are measured on an anchor, and it is centered over`() {
    assertEquals(
      Rectangle(70, 60, 60, 20),
      tip(
        """"positionAnchor":"--a","width":"calc(1 * anchor-size(width) + 1 * 20px)","height":"anchor-size(height)",
          "justifySelf":"anchor-center","top":"anchor(bottom)""""
      )
    )
  }

  @Test
  fun `an element that does not fit takes the first fallback that does`() {
    val flipped = area("end", "center", ""","positionTry":[{"flips":["y"]}]""")
    assertEquals(60, tip(flipped).y)
    assertEquals(65, tip(flipped, anchorY = 75).y)
    val turned = area("end", "center", ""","positionTry":[{"flips":["start"]}]""")
    assertEquals(120 to 80, tip(turned, anchorY = 75).let { it.x to it.y })
    val ruled =
      area("end", "center", ""","positionTry":[{"style":{"positionArea":["center","right"],"marginLeft":3}}]""")
    assertEquals(123, tip(ruled, anchorY = 75).x)
    val elsewhere = area("end", "center", ""","positionTry":[{"area":["center","left"]}]""")
    assertEquals(60, tip(elsewhere, anchorY = 75).x)
  }

  @Test
  fun `the way with the most room goes first when asked`() {
    val asked = area("end", "center", ""","positionTry":[{"flips":["y"]}],"positionTryOrder":"height"""")
    assertEquals(40, tip(asked, anchorY = 50).y)
  }

  @Test
  fun `flips turn the insets and the words in them`() {
    val style = """"top":"anchor(--a bottom)","left":"anchor(--a left)","positionTry":[{"flips":["y","x"]}]"""
    assertEquals(Rectangle(100, 65, 20, 10), tip(style, anchorY = 75))
  }

  @Test
  fun `an element hides as position-visibility says`() {
    assertEquals(0, tip(area("end", "center", ""","positionVisibility":["anchor-valid"]"""), name = "--b").width)
    assertEquals(0, tip(area("end", "center", ""","positionVisibility":["no-overflow"]"""), anchorY = 80).width)
    assertEquals(20, tip(area("end", "center", ""","positionVisibility":["always"]"""), anchorY = 80).width)
  }

  @Test
  fun `a name kept to one panel is not found outside it`() {
    val inner = laidOut("", box(40, 20).also { it.anchorNames = AnchorNames(listOf("--a")) } to "")
    inner.panel.anchorNames = AnchorNames(scoped = listOf("--a"))
    val seeker = box(20, 10)
    laidOut("", inner.panel to "", seeker to "")
    val search = AnchorSearch(seeker, DefaultAnchor.None)
    assertEquals(null, search.find("--a"))
    inner.panel.anchorNames = null
    assertEquals(
      inner.panel.getComponent(0),
      AnchorSearch(seeker, DefaultAnchor.None).find("--a")
    )
  }
}
