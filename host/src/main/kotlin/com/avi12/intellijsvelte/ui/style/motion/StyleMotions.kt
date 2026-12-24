package com.avi12.intellijsvelte.ui.style.motion

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.ui.Tag
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.motion.blend.ColorBlend
import com.avi12.intellijsvelte.ui.style.motion.blend.Resting
import com.avi12.intellijsvelte.ui.style.motion.scroll.NamedTimelines
import com.avi12.intellijsvelte.ui.style.motion.scroll.NodeTimelines
import com.intellij.ui.scale.JBUIScale
import com.intellij.util.ui.accessibility.ScreenReader
import java.awt.event.HierarchyEvent

/**
 * Where a node's style is set. One with no transition and no animation is taken at once, as is any for a user who has a
 * screen reader; otherwise the host moves the node to it, one frame at a time, so the app never measures or animates
 * anything itself.
 */
internal object StyleMotions {
  /** Gives [node] the style [style] says; [restyle] paints the node with whatever style it now holds. */
  fun set(
    node: UiNode,
    style: JsonValue,
    restyle: (UiNode) -> Unit
  ) {
    val driver = node.motion ?: StyleDriver(node, restyle).also { node.motion = it }
    driver.set(Members.of(style))
  }
}

/** The style of one node on the screen: it asks [NodeMotion] what each moment shows, and paints that. */
internal class StyleDriver(
  private val node: UiNode,
  private val restyle: (UiNode) -> Unit
) : FrameRider {
  private val motion = NodeMotion()
  private var target = Members()
  private var shown: Members? = null
  private var isWatched = false

  // Whether the node holds the first picture of a motion that starts once it is on screen
  private var isWaiting = false
  private val sizes = SizeProbe(node) { show(it) }
  private val resting = Resting(::restingOf, sizes)
  private val timelines = NodeTimelines(node, ::scrolled)
  private var isPainting = false

  /** The timelines and the triggers the style gives a name. */
  var named = NamedTimelines(target)
    private set

  fun set(next: Members) {
    MotionFrames.leave(this)
    timelines.release()
    target = next
    named = NamedTimelines(next)
    shown = null
    isWaiting = false
    if (!motion.isMoving(next)) {
      motion.settle(next)
      show(next)
      return
    }
    sizes.take(next)
    val now = MotionFrames.now()
    if (ScreenReader.isActive()) {
      motion.change(next, now, resting, isSeen = false)
      show(motion.end(resting))
      return
    }
    watch()
    // A node that is not displayed yet is seen as soon as its parent is
    val isSeen = node.isVisibleAttribute && node.component.parent?.isShowing == true
    motion.change(next, now, resting, isSeen)
    isWaiting = !isSeen
    val frame = motion.frameAt(now, resting, timelines)
    show(frame.members)
    if (isSeen) {
      ride(frame)
    }
  }

  // The scrollers of a style may come with the rest of its batch, and are laid out after it, so they are asked again
  private fun ride(frame: MotionFrame) {
    val rest = 0.0.takeIf { motion.isScrolled } ?: frame.rest
    rest?.let { MotionFrames.ride(this, it) }
  }

  private fun scrolled() {
    // What a frame shows may move a scroller itself
    if (isPainting) {
      return
    }
    frame(MotionFrames.now())?.let { MotionFrames.ride(this, it) }
  }

  override fun frame(now: Double): Double? {
    if (!node.component.isShowing) {
      timelines.release()
      return null
    }
    isPainting = true
    try {
      val frame = motion.frameAt(now, resting, timelines)
      show(frame.members)
      return frame.rest
    } finally {
      isPainting = false
    }
  }

  // What left the screen stops its frames; back on it, an animation is where it would be by now, and what has never
  // been seen starts.
  private fun watch() {
    if (isWatched) {
      return
    }
    isWatched = true
    node.component.addHierarchyListener { event ->
      val isChanged = event.changeFlags and HierarchyEvent.SHOWING_CHANGED.toLong() != 0L
      val isShown = isChanged && node.component.isShowing
      if (isShown) {
        appear()
      }
    }
  }

  private fun appear() {
    if (isWaiting) {
      isWaiting = false
      motion.restart(MotionFrames.now())
    }
    ride(motion.frameAt(MotionFrames.now(), resting, timelines))
  }

  private fun show(members: Members) {
    val isShown = members == shown
    if (isShown) {
      return
    }
    shown = members
    node.style = members.toStyle()
    restyle(node)
  }

  // What the component itself looks like where the style says nothing; `JsonNull` where that is no value to move from
  private fun restingOf(key: String): JsonValue? =
    when {
      key == StyleKey.COLOR -> {
        colorOf(node.look.restoredForeground().rgb)
      }

      key == StyleKey.BACKGROUND_COLOR -> {
        val native = colorOf(node.look.restoredBackground().rgb).takeIf { node.look.isOpaque }
        native ?: JsonNull.takeIf { node.tag == Tag.BUTTON }
      }

      key == StyleKey.FONT_SIZE -> {
        JsonNumber(node.look.font.size2D / JBUIScale.scale(1f).toDouble())
      }

      Resting.isTextColored(key) -> {
        target[StyleKey.COLOR].takeUnless { it == JsonNull } ?: restingOf(StyleKey.COLOR)
      }

      else -> {
        null
      }
    }

  private fun colorOf(argb: Int): JsonValue = JsonString(ColorBlend.textOf(argb))
}
