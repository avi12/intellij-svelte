package com.avi12.intellijsvelte.ui.style.motion

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.effects.Filter
import com.avi12.intellijsvelte.ui.style.effects.TransformStep
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

private const val CLOSE = 0.001

class MotionTest {
  private fun parse(text: String) = Style.parse(JsonReader(text).readDocument())

  private val linear = "\"animationEasing\":[\"0\",\"0\",\"1\",\"1\"]"

  @Test
  fun `transitions are read by key and all covers the rest`() {
    val json =
      JsonReader(
        """{"transitions":["height 200 0 0 1 1 0","all 100 0.25 0.1 0.25 1 50","bad 1 2"]}"""
      ).readDocument()
    val transitions = Transitions.parse(json)
    assertEquals(200.0, transitions.of(StyleKey.HEIGHT)?.millis)
    assertEquals(100.0, transitions.of(StyleKey.WIDTH)?.millis)
    assertEquals(50.0, transitions.of(StyleKey.WIDTH)?.delayMillis)
    assertNull(Transitions().of(StyleKey.WIDTH))
    assertTrue(Transitions.parse(JsonReader("{}").readDocument()).isEmpty)
  }

  @Test
  fun `a transition waits out its delay, follows its curve and ends on the target`() {
    val style = parse("""{"width":100,"transitions":["width 100 0 0 1 1 50"]}""")
    val from = style.copy(width = 0)
    assertEquals(0, Motion.sample(style, from, 25.0, 0.0).style.width)
    assertEquals(50, Motion.sample(style, from, 100.0, 0.0).style.width)
    assertFalse(Motion.sample(style, from, 100.0, 0.0).isFinished)
    val done = Motion.sample(style, from, 150.0, 0.0)
    assertEquals(100, done.style.width)
    assertTrue(done.isFinished)
  }

  @Test
  fun `a channel with no value on one side jumps`() {
    val style = parse("""{"width":100,"height":40,"transitions":["width 100 0 0 1 1 0"]}""")
    val sample = Motion.sample(style, style.copy(width = 0, height = 0), 50.0, 0.0)
    assertEquals(50 to 40, sample.style.width to sample.style.height)
    val fromAuto = Motion.sample(style, style.copy(width = null), 50.0, 0.0)
    assertEquals(100, fromAuto.style.width)
  }

  @Test
  fun `colors blend by channel and padding moves`() {
    val style = parse("""{"backgroundColor":"#ff0000","paddingLeft":20,"transitions":["all 100 0 0 1 1 0"]}""")
    val from = style.copy(backgroundColor = 0xFF0000FF.toInt(), padding = style.padding.copy(left = 0))
    val half = Motion.sample(style, from, 50.0, 0.0).style
    assertEquals(10, half.padding.left)
    val color = half.backgroundColor ?: error("no color")
    // The curve is solved by search, so a half is within a step of 128
    assertTrue(((color ushr 16) and 0xFF) in 127..128 && (color and 0xFF) in 127..128 && (color ushr 24) == 0xFF)
  }

  private fun animation(
    extra: String = "",
    frames: String = "\"0\":{\"width\":0},\"100\":{\"width\":100}"
  ): Animation {
    val json =
      JsonReader(
        "{\"animationDuration\":100,$linear,\"animationIterations\":\"1\",\"keyframes\":{$frames}$extra}"
      ).readDocument()
    return Animation.parse(json) ?: error("no animation")
  }

  @Test
  fun `an animation moves between its keyframes`() {
    val animation = animation()
    assertEquals(25, animation.sample(25.0, Style()).style.width)
    assertFalse(animation.sample(99.0, Style()).isFinished)
    val end = animation.sample(100.0, Style(width = 7))
    assertTrue(end.isFinished)
    // No fill mode: back to the style
    assertEquals(7, end.style.width)
  }

  @Test
  fun `a missing first keyframe starts from the style and a forwards fill holds the end`() {
    val animation = animation(extra = ",\"animationFill\":\"forwards\"", frames = "\"100\":{\"width\":50}")
    assertEquals(FillMode.FORWARDS, animation.fill)
    assertEquals(30, animation.sample(50.0, Style(width = 10)).style.width)
    assertEquals(50, animation.sample(500.0, Style(width = 10)).style.width)
  }

  @Test
  fun `delay holds the first keyframe only with a backwards fill`() {
    val held = animation(extra = ",\"animationDelay\":50,\"animationFill\":\"backwards\"")
    assertEquals(0, held.sample(10.0, Style(width = 9)).style.width)
    val plain = animation(extra = ",\"animationDelay\":50")
    assertEquals(9, plain.sample(10.0, Style(width = 9)).style.width)
  }

  @Test
  fun `iterations repeat, alternate turns back and infinite never ends`() {
    val twice = animation(extra = ",\"animationDirection\":\"alternate\"").copy(iterations = 2.0)
    assertEquals(PlayDirection.ALTERNATE, twice.direction)
    assertEquals(25, twice.sample(25.0, Style()).style.width)
    assertEquals(75, twice.sample(125.0, Style()).style.width)
    assertTrue(twice.sample(200.0, Style()).isFinished)
    val forever = animation().copy(iterations = Double.POSITIVE_INFINITY)
    assertFalse(forever.sample(1_000_000.0, Style()).isFinished)
    assertEquals(50, forever.sample(1_000_050.0, Style()).style.width)
  }

  @Test
  fun `an animation needs a duration, an easing and keyframes`() {
    assertNull(Animation.parse(JsonReader("""{"keyframes":{"0":{"width":1}}}""").readDocument()))
    assertNull(Animation.parse(JsonReader("{\"animationDuration\":100,$linear}").readDocument()))
    assertNull(
      Animation.parse(JsonReader("""{"animationDuration":100,"keyframes":{"0":{"width":1}}}""").readDocument())
    )
  }

  @Test
  fun `style reads the animation and the transitions it was sent`() {
    val style =
      parse(
        "{\"transitions\":[\"width 100 0 0 1 1 0\"],\"animationDuration\":10,$linear,\"keyframes\":{\"0\":{\"height\":3}}}"
      )
    assertFalse(style.transitions.isEmpty)
    assertEquals(
      setOf(Channel.HEIGHT),
      style.animation
        ?.frames
        ?.single()
        ?.values
        ?.keys
    )
  }

  @Test
  fun `transforms and filters blend, the missing side doing nothing`() {
    val moving = "\"transitions\":[\"all 100 0 0 1 1 0\"]"
    val from = parse("""{$moving}""")
    val to = parse("""{"rotate":[{"kind":"rotate","degrees":90}],"filter":[{"kind":"blur","radius":8}],$moving}""")
    val half = Motion.sample(to, from, 50.0, 0.0).style.effects
    val turned = half.transform.steps.single() as TransformStep.Rotate
    val blurred = half.filters.single() as Filter.Blurred
    assertEquals(45.0, turned.degrees, CLOSE)
    assertEquals(4.0, blurred.radius, CLOSE)
  }

  @Test
  fun `keyframes move a transform from the style to the step`() {
    val frames = """"keyframes":{"100":{"transform":[{"kind":"scale","x":3,"y":3}]}}"""
    val style = parse("""{"animationDuration":100,$linear,$frames}""")
    val half = Motion.sample(style, null, 0.0, 50.0).style.effects
    val scaled = half.transform.steps.single() as TransformStep.Scale
    assertEquals(2.0, scaled.x, CLOSE)
  }

  @Test
  fun `a starting style is what the entry moves from`() {
    val style = parse("""{"opacity":1,"startingStyle":{"opacity":0},"transitions":["opacity 100 0 0 1 1 0"]}""")
    val entry = requireNotNull(style.startingStyle)
    val half = Motion.sample(style, entry, 50.0, 0.0).style
    assertEquals(0.5, half.effects.opacity)
  }
}
