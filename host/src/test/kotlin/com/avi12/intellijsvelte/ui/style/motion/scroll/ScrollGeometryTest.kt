package com.avi12.intellijsvelte.ui.style.motion.scroll

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.ui.style.length.Length
import com.avi12.intellijsvelte.ui.style.motion.Members
import com.avi12.intellijsvelte.ui.style.motion.NodeMotion
import com.avi12.intellijsvelte.ui.style.motion.blend.Resting
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

/** A pane 100 px high that is scrolled so far, over 500 px, and an element of 40 px that starts at 200. */
private class Pane(
  var offset: Double,
  private val trigger: TimelineTrigger? = null
) : Timelines {
  private val whole
    get() = ScrollGeometry(offset, furthest = 400.0, port = 100.0)
  private val passing
    get() = whole.copy(subject = Subject(200.0, 40.0))

  override fun geometryOf(source: TimelineSource): ScrollGeometry? =
    when (source) {
      is TimelineSource.Scroll -> whole
      is TimelineSource.View -> passing.copy(inset = source.inset)
      else -> null
    }

  override fun isTriggerOn(
    name: String,
    isAlreadyOn: Boolean
  ): Boolean? = trigger?.isOnAt(passing, isAlreadyOn)
}

class ScrollGeometryTest {
  private val passing = ScrollGeometry(0.0, furthest = 400.0, port = 100.0, subject = Subject(200.0, 40.0))

  private fun ends(part: RangeName?) = passing.placeOf(part, 0.0) to passing.placeOf(part, 100.0)

  @Test
  fun `each part of a view timeline is where the element meets the visible part`() {
    assertEquals(100.0 to 240.0, ends(null))
    assertEquals(100.0 to 240.0, ends(RangeName.COVER))
    assertEquals(140.0 to 200.0, ends(RangeName.CONTAIN))
    assertEquals(100.0 to 140.0, ends(RangeName.ENTRY))
    assertEquals(200.0 to 240.0, ends(RangeName.EXIT))
    assertEquals(100.0 to 140.0, ends(RangeName.ENTRY_CROSSING))
    assertEquals(200.0 to 240.0, ends(RangeName.EXIT_CROSSING))
    assertEquals(0.0 to 400.0, ends(RangeName.SCROLL))
  }

  @Test
  fun `an element larger than the visible part contains it once it fills it`() {
    val tall = passing.copy(subject = Subject(200.0, 300.0))
    assertEquals(200.0, tall.placeOf(RangeName.CONTAIN, 0.0))
    assertEquals(400.0, tall.placeOf(RangeName.CONTAIN, 100.0))
  }

  @Test
  fun `an inset takes the ends of the visible part in`() {
    val inset = ViewInset(Length.Linear(10.0), Length.Linear(0.0, percent = 20.0))
    val shorter = passing.copy(inset = inset)
    assertEquals(120.0, shorter.placeOf(RangeName.COVER, 0.0))
    assertEquals(230.0, shorter.placeOf(RangeName.COVER, 100.0))
  }

  @Test
  fun `a range starts and ends at a length or a share of its part`() {
    val start = RangePlace(RangeName.ENTRY, Length.Linear(0.0, percent = 50.0))
    val end = RangePlace(null, Length.Linear(20.0))
    assertEquals(120.0 to 120.0, passing.endsOf(ScrollRange(start, end)))
  }

  private fun widthAt(
    pane: Pane,
    style: String
  ): Int? {
    val motion = NodeMotion()
    val resting = Resting()
    motion.change(Members.of(JsonReader(style).readDocument()), 0.0, resting)
    return motion
      .frameAt(0.0, resting, pane)
      .members
      .toStyle()
      .width
  }

  private fun animated(
    timeline: String,
    more: String = "",
    frames: String = """{"0":{"width":0},"100":{"width":100}}"""
  ) = """{"width":7,"animationEasing":["0","0","1","1"],"animationTimeline":$timeline,$more"keyframes":$frames}"""

  private val scroll = """{"kind":"scroll","scroller":"nearest","axis":"block"}"""
  private val view = """{"kind":"view","axis":"block"}"""

  @Test
  fun `an animation goes as far as its scroller, whatever its duration says`() {
    assertEquals(25, widthAt(Pane(100.0), animated(scroll)))
    assertEquals(25, widthAt(Pane(100.0), animated(scroll, "\"animationDuration\":\"auto\",")))
    assertEquals(25, widthAt(Pane(100.0), animated(scroll, "\"animationDuration\":1000,")))
    assertEquals(100, widthAt(Pane(400.0), animated(scroll)))
    assertEquals(50, widthAt(Pane(100.0), animated(scroll, "\"animationIterations\":\"2\",")))
  }

  @Test
  fun `an element shows its keyframes while it is in view, and beside that what its fill says`() {
    assertEquals(50, widthAt(Pane(170.0), animated(view)))
    assertEquals(7, widthAt(Pane(300.0), animated(view)))
    assertEquals(100, widthAt(Pane(300.0), animated(view, "\"animationFill\":\"both\",")))
    val end = "\"animationRangeEnd\":{\"range\":\"entry\",\"at\":\"100%\"},"
    val entry = "\"animationRangeStart\":{\"range\":\"entry\"},$end"
    assertEquals(50, widthAt(Pane(120.0), animated(view, entry)))
  }

  @Test
  fun `a keyframe may sit in a part of the timeline`() {
    val frames = """{"entry 100":{"width":80},"exit 0":{"width":80}}"""
    assertEquals(80, widthAt(Pane(170.0), animated(view, frames = frames)))
  }

  @Test
  fun `with no scroller an animation shows nothing`() {
    assertEquals(7, widthAt(Pane(100.0), animated("\"none\"", "\"animationFill\":\"both\",")))
    val motion = NodeMotion()
    motion.change(Members.of(JsonReader(animated(scroll)).readDocument()), 0.0, Resting())
    assertEquals(
      7,
      motion
        .frameAt(0.0, Resting())
        .members
        .toStyle()
        .width
    )
    assertNull(motion.frameAt(0.0, Resting()).rest)
  }

  @Test
  fun `a trigger plays an animation as its element comes, and back as it goes`() {
    val trigger =
      TimelineTrigger(
        TimelineSource.View(ScrollAxis.BLOCK, ViewInset()),
        activation = ScrollRange(RangePlace(RangeName.CONTAIN), RangePlace(RangeName.CONTAIN)),
        active = ScrollRange(RangePlace(RangeName.COVER), RangePlace(RangeName.COVER))
      )
    val pane = Pane(0.0, trigger)
    val motion = NodeMotion()
    val resting = Resting()
    val actions = """{"triggers":[{"name":"--show","actions":["play-forwards","play-backwards"]}]}"""
    val style =
      """{"animationDuration":100,"animationFill":"both","animationEasing":["0","0","1","1"],
      "animationTrigger":$actions,"keyframes":{"0":{"width":0},"100":{"width":100}}}"""
    motion.change(Members.of(JsonReader(style).readDocument()), 0.0, resting)

    fun widthAt(
      now: Double,
      offset: Double
    ): Int? {
      pane.offset = offset
      return motion
        .frameAt(now, resting, pane)
        .members
        .toStyle()
        .width
    }
    assertEquals(0, widthAt(50.0, 0.0))
    assertNull(motion.frameAt(50.0, resting, pane).rest)
    assertEquals(0, widthAt(60.0, 150.0))
    assertEquals(40, widthAt(100.0, 150.0))
    assertEquals(60, widthAt(120.0, 110.0))
    assertEquals(100, widthAt(200.0, 110.0))
    assertEquals(100, widthAt(300.0, 50.0))
    assertEquals(70, widthAt(330.0, 50.0))
    assertEquals(0, widthAt(400.0, 50.0))
    assertNull(motion.frameAt(400.0, resting, pane).rest)
  }
}
