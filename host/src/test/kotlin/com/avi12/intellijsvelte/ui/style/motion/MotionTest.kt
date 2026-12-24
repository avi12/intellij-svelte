package com.avi12.intellijsvelte.ui.style.motion

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.ui.style.Part
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.effects.Filter
import com.avi12.intellijsvelte.ui.style.effects.TransformStep
import com.avi12.intellijsvelte.ui.style.motion.blend.Resting
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

private const val CLOSE = 0.001
private const val LINEAR = "0 0 1 1"

/** One element's style in time, asked about any moment. */
private class Timeline(
  private vararg val styles: Pair<Double, String>
) {
  private val resting = Resting()

  fun frame(now: Double): MotionFrame {
    val motion = NodeMotion()
    for ((at, text) in styles.filter { it.first <= now }) {
      motion.frameAt(at, resting)
      motion.change(Members.of(JsonReader(text).readDocument()), at, resting)
    }
    return motion.frameAt(now, resting)
  }

  fun style(now: Double): Style = frame(now).members.toStyle()
}

private fun animated(
  members: String,
  frames: String = """{"0":{"width":0},"100":{"width":100}}"""
) = """{"animationNames":"a","animationDuration":100,"animationEasing":["0","0","1","1"],$members"keyframes":$frames}"""

class MotionTest {
  private fun moving(
    from: String,
    to: String,
    transitions: String = "all 100 $LINEAR 0"
  ) = Timeline(0.0 to """{$from}""", 0.0 to """{$to,"transitions":["$transitions"]}""")

  @Test
  fun `a transition waits out its delay, follows its curve and ends on the target`() {
    val timeline = moving("\"width\":0", "\"width\":100", "width 100 $LINEAR 50")
    assertEquals(0, timeline.style(25.0).width)
    assertEquals(25.0, timeline.frame(25.0).rest)
    assertEquals(50, timeline.style(100.0).width)
    assertEquals(0.0, timeline.frame(100.0).rest)
    assertEquals(100, timeline.style(150.0).width)
    assertNull(timeline.frame(150.0).rest)
  }

  @Test
  fun `a negative delay starts part way through`() {
    assertEquals(25, moving("\"width\":0", "\"width\":100", "width 100 $LINEAR -25").style(0.0).width)
  }

  @Test
  fun `only what the transition names moves, and a word has nothing between`() {
    val timeline = moving("\"width\":0,\"height\":0", "\"width\":100,\"height\":40", "width 100 $LINEAR 0")
    val half = timeline.style(50.0)
    assertEquals(50 to 40, half.width to half.height)
    assertEquals(100, moving("\"height\":1", "\"width\":100").style(50.0).width)
  }

  @Test
  fun `a side that says nothing is at the value CSS starts from`() {
    val half =
      moving(
        "\"width\":1",
        "\"opacity\":0,\"paddingLeft\":20,\"boxShadow\":[{\"x\":4,\"y\":0,\"blur\":0,\"spread\":0,\"color\":-65536,\"isInset\":false}]"
      ).style(50.0)
    assertEquals(0.5, half.effects.opacity, CLOSE)
    assertEquals(10, half.padding.left)
    val shadow = half.effects.boxShadows.single()
    assertEquals(2.0, shadow.x, CLOSE)
    assertEquals(0x80FF0000.toInt(), shadow.color)
  }

  @Test
  fun `a restyle leaves what is under way alone`() {
    val rule = "\"transitions\":[\"all 100 $LINEAR 0\"]"
    val timeline =
      Timeline(
        0.0 to "{\"width\":0,$rule}",
        10.0 to "{\"width\":100,$rule}",
        60.0 to "{\"width\":100,\"height\":7,$rule}"
      )
    assertEquals(75, timeline.style(85.0).width)
    assertEquals(100, timeline.style(110.0).width)
  }

  @Test
  fun `a change back takes only the time the first one had`() {
    val rule = "\"transitions\":[\"all 100 $LINEAR 0\"]"
    val timeline =
      Timeline(0.0 to "{\"width\":0,$rule}", 0.0 to "{\"width\":100,$rule}", 40.0 to "{\"width\":0,$rule}")
    assertEquals(40, timeline.style(40.0).width)
    assertEquals(20, timeline.style(60.0).width)
    assertEquals(0, timeline.style(80.0).width)
    assertNull(timeline.frame(80.0).rest)
  }

  @Test
  fun `a transition taken away stops at once`() {
    val timeline =
      Timeline(
        0.0 to """{"width":0}""",
        0.0 to """{"width":100,"transitions":["all 100 $LINEAR 0"]}""",
        50.0 to """{"width":100}"""
      )
    assertEquals(100, timeline.style(50.0).width)
  }

  @Test
  fun `an element on its way to be hidden shows until it is gone, when it may`() {
    val fade = "\"opacity 100 $LINEAR 0\""
    val away = "\"display\":\"none\",\"opacity\":0"
    val waiting =
      Timeline(
        0.0 to """{"opacity":1}""",
        0.0 to """{$away,"transitions":[$fade,"display 100 $LINEAR 0 allow-discrete"]}"""
      )
    assertFalse(waiting.style(99.0).isHidden)
    assertEquals(0.5, waiting.style(50.0).effects.opacity, CLOSE)
    assertTrue(waiting.style(100.0).isHidden)
    val sudden = Timeline(0.0 to """{"opacity":1}""", 0.0 to """{$away,"transitions":[$fade]}""")
    assertTrue(sudden.style(0.0).isHidden)
    assertNull(sudden.frame(0.0).rest)
  }

  @Test
  fun `a starting style is what the entry moves from, each time the element is displayed`() {
    val shown = """{"opacity":1,"startingStyle":{"opacity":0},"transitions":["opacity 100 $LINEAR 0"]}"""
    val timeline = Timeline(0.0 to shown, 200.0 to """{"display":"none"}""", 300.0 to shown)
    assertEquals(0.5, timeline.style(50.0).effects.opacity, CLOSE)
    assertEquals(1.0, timeline.style(150.0).effects.opacity, CLOSE)
    assertEquals(0.25, timeline.style(325.0).effects.opacity, CLOSE)
  }

  @Test
  fun `transforms and filters blend, the missing side doing nothing`() {
    val half =
      moving(
        "\"width\":1",
        "\"rotate\":[{\"kind\":\"rotate\",\"degrees\":90}],\"filter\":[{\"kind\":\"blur\",\"radius\":8}]"
      ).style(50.0).effects
    assertEquals(45.0, (half.transform.steps.single() as TransformStep.Rotate).degrees, CLOSE)
    assertEquals(4.0, (half.filters.single() as Filter.Blurred).radius, CLOSE)
  }

  @Test
  fun `an animation moves between its keyframes and ends on the style`() {
    val timeline = Timeline(0.0 to animated("\"width\":7,"))
    assertEquals(25, timeline.style(25.0).width)
    assertEquals(0.0, timeline.frame(99.0).rest)
    assertEquals(7, timeline.style(100.0).width)
    assertNull(timeline.frame(100.0).rest)
  }

  @Test
  fun `a missing first keyframe starts from the style and a forwards fill holds the end`() {
    val timeline = Timeline(0.0 to animated("\"width\":10,\"animationFill\":\"forwards\",", """{"100":{"width":50}}"""))
    assertEquals(30, timeline.style(50.0).width)
    assertEquals(50, timeline.style(500.0).width)
  }

  @Test
  fun `a delay holds the first keyframe only with a backwards fill`() {
    val delay = "\"width\":9,\"animationDelay\":50,"
    assertEquals(0, Timeline(0.0 to animated("$delay\"animationFill\":\"backwards\",")).style(10.0).width)
    val plain = Timeline(0.0 to animated(delay))
    assertEquals(9, plain.style(10.0).width)
    assertEquals(40.0, plain.frame(10.0).rest)
  }

  @Test
  fun `runs repeat, alternate turns back and infinite never ends`() {
    val twice = Timeline(0.0 to animated("\"animationIterations\":\"2\",\"animationDirection\":\"alternate\","))
    assertEquals(25, twice.style(25.0).width)
    assertEquals(75, twice.style(125.0).width)
    assertNull(twice.frame(200.0).rest)
    val forever = Timeline(0.0 to animated("\"animationIterations\":\"infinite\","))
    assertEquals(50, forever.style(1_000_050.0).width)
    assertEquals(0.0, forever.frame(1_000_050.0).rest)
  }

  @Test
  fun `a pause holds an animation where it is, with no frame, and it goes on from there`() {
    val timeline =
      Timeline(
        0.0 to animated(""),
        40.0 to animated("\"animationPlayState\":\"paused\","),
        1000.0 to animated("")
      )
    assertEquals(40, timeline.style(500.0).width)
    assertNull(timeline.frame(500.0).rest)
    assertEquals(60, timeline.style(1020.0).width)
  }

  @Test
  fun `an animation of the same name goes on through a restyle, and another one starts`() {
    val other = animated("").replace("\"a\"", "\"b\"")
    val timeline = Timeline(0.0 to animated(""), 50.0 to animated("\"height\":3,"), 60.0 to other)
    assertEquals(55, timeline.style(55.0).width)
    assertEquals(20, timeline.style(80.0).width)
  }

  @Test
  fun `several animations run beside each other, a later one on top`() {
    val growing = """{"0":{"width":0,"height":0},"100":{"width":100,"height":100}}"""
    val frames = """[$growing,{"0":{"width":500},"100":{"width":500}}]"""
    val both =
      """{"animationNames":["a","b"],"animationDuration":[100,50],"animationEasing":["0","0","1","1"],"keyframes":$frames}"""
    val timeline = Timeline(0.0 to both)
    val early = timeline.style(25.0)
    assertEquals(500 to 25, early.width to early.height)
    assertEquals(75, timeline.style(75.0).width)
  }

  @Test
  fun `a keyframe has an easing of its own, and may add to the style`() {
    val stepped = """{"0":{"width":0,"animationEasing":["steps","2","jump-end"]},"100":{"width":100}}"""
    assertEquals(50, Timeline(0.0 to animated("", stepped)).style(60.0).width)
    val added = """{"0":{"width":0},"100":{"width":100}}"""
    val timeline = Timeline(0.0 to animated("\"width\":7,\"animationComposition\":\"add\",", added))
    assertEquals(57, timeline.style(50.0).width)
  }

  @Test
  fun `a value that does not go straight follows its path`() {
    val frames =
      """{"0":{"color":"#ff0000","height":1,"paths":{"color":[[0.5,"#00ffff"]],"height":[[0.5,1],[0.5,9]]}},""" +
        """"100":{"color":"#ff0000","height":9}}"""
    val timeline = Timeline(0.0 to animated("", frames))
    assertEquals(0xFF00FFFF.toInt(), timeline.style(50.0).color)
    assertEquals(1 to 9, timeline.style(49.0).height to timeline.style(51.0).height)
  }

  @Test
  fun `an element that is not displayed runs no animation, and starts it when it is`() {
    val hidden = animated("\"display\":\"none\",\"animationIterations\":\"infinite\",")
    val timeline = Timeline(0.0 to hidden, 500.0 to animated(""))
    assertNull(timeline.frame(100.0).rest)
    assertEquals(10, timeline.style(510.0).width)
  }

  @Test
  fun `the keys an older style engine writes and those of a newer one do no harm`() {
    val growing = """"keyframes":{"0":{"width":0},"100":{"width":100}}"""
    val old = """{"animationDuration":100,"animationEasing":["0","0","1","1"],$growing}"""
    assertEquals(50, Timeline(0.0 to old).style(50.0).width)
    val unknown = """{"width":3,"animationDuration":100,"animationEasing":["spring","1"],$growing}"""
    assertEquals(3, Timeline(0.0 to unknown).style(50.0).width)
  }

  @Test
  fun `a width moves between px and a share of its parent`() {
    val half = moving("\"widthPercent\":20", "\"widthPercent\":40").frame(50.0).members
    assertEquals(30.0, half.toStyle().widthPercent)
    assertEquals(setOf(StyleKey.WIDTH, StyleKey.TRANSITIONS), half.keys)
  }

  @Test
  fun `a part of a component moves by its own lines alone`() {
    val from = "\"parts\":{\"fill\":{\"backgroundColor\":\"#000000\",\"borderRadius\":0}}"
    val to = "\"parts\":{\"fill\":{\"backgroundColor\":\"#ffffff\",\"borderRadius\":10}}"
    val still = moving(from, to).style(50.0).part(Part.FILL)
    assertEquals(0xFFFFFFFF.toInt(), still.backgroundColor)
    val half = moving(from, to, "parts.fill.borderRadius 100 $LINEAR 0").style(50.0).part(Part.FILL)
    assertEquals(0xFFFFFFFF.toInt() to 5, half.backgroundColor to half.appearance.borderRadius)
  }

  @Test
  fun `what of a part reads a custom property goes along its path`() {
    val style = "\"parts\":{\"fill\":{\"borderRadius\":0}},"
    val path = """"paths":{"parts":[[0.5,{"fill":{"borderRadius":40}}]]}"""
    val frames = """{"0":{"parts":{"fill":{"borderRadius":0}},$path},"100":{"parts":{"fill":{"borderRadius":10}}}}"""
    val timeline = Timeline(0.0 to animated(style, frames))
    assertEquals(
      20,
      timeline
        .style(25.0)
        .part(Part.FILL)
        .appearance.borderRadius
    )
    assertEquals(
      25,
      timeline
        .style(75.0)
        .part(Part.FILL)
        .appearance.borderRadius
    )
  }

  @Test
  fun `a transition goes along the path a custom property takes`() {
    val moving = "\"transitions\":[\"all 100 $LINEAR 0\"]"
    val path = "\"transitionPaths\":{\"color\":[[0.5,\"#ffff00\"]]}"
    val timeline =
      Timeline(
        0.0 to "{\"color\":\"#ff0000\",$moving}",
        0.0 to "{\"color\":\"#00ff00\",$moving,$path}",
        // The next style says nothing of the way, which goes on
        20.0 to "{\"color\":\"#00ff00\",$moving}"
      )
    assertEquals(0xFFFFFF00.toInt(), timeline.style(50.0).color)
    assertEquals(0xFF00FF00.toInt(), timeline.style(100.0).color)
  }

  @Test
  fun `a user who wants no motion sees what is left of it`() {
    fun endOf(style: String): Int? {
      val motion = NodeMotion()
      motion.change(Members.of(JsonReader(style).readDocument()), 0.0, Resting())
      return motion.end(Resting()).toStyle().width
    }
    assertEquals(100, endOf(animated("\"width\":7,\"animationFill\":\"forwards\",")))
    assertEquals(7, endOf(animated("\"width\":7,")))
    assertEquals(7, endOf(animated("\"width\":7,\"animationIterations\":\"infinite\",")))
  }
}
