package com.avi12.intellijsvelte.ui.style.motion

import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.style.Style
import com.intellij.util.ui.accessibility.ScreenReader
import java.awt.event.HierarchyEvent
import java.util.WeakHashMap
import javax.swing.Timer

private const val FRAME_MILLIS = 15
private const val NANOS_PER_MILLI = 1_000_000.0

/**
 * Where a node's style is set. A style with no `transition` and no `animation`, or a node that is not on screen
 * (or whose user has a screen reader), takes it at once; otherwise the host moves the node to it from a timer, one
 * frame at a time, so the app never measures or animates anything itself.
 */
internal object StyleMotions {
  private val states = WeakHashMap<UiNode, MotionState>()

  /** Gives [node] the style [target] resolved to; [restyle] paints the node with whatever style it now holds. */
  fun set(
    node: UiNode,
    target: Style,
    restyle: (UiNode) -> Unit
  ) {
    val state = states.getOrPut(node) { MotionState(restyle).also { watch(node, it) } }
    state.timer?.stop()
    val previous = state.target
    val from = node.style
    state.target = target
    val isMoving = !target.transitions.isEmpty || target.animation != null
    val isAnimated = isMoving && node.component.isShowing && !ScreenReader.isActive()
    if (!isAnimated) {
      node.style = target
      restyle(node)
      return
    }
    val now = System.nanoTime()
    state.from = from
    state.transitionStarted = now
    val isNewAnimation = target.animation != previous.animation
    if (isNewAnimation) {
      state.animationStarted = now
    }
    begin(node, state)
  }

  // A node that comes on screen again starts the animation its style asks for, which stopped when it left.
  private fun watch(
    node: UiNode,
    state: MotionState
  ) {
    node.component.addHierarchyListener { event ->
      val isShown = event.changeFlags and HierarchyEvent.SHOWING_CHANGED.toLong() != 0L && node.component.isShowing
      val shouldAnimate = isShown && state.target.animation != null
      if (shouldAnimate) {
        begin(node, state)
      }
    }
  }

  private fun begin(
    node: UiNode,
    state: MotionState
  ) {
    state.timer?.stop()
    val tick = {
      val now = System.nanoTime()
      val sample =
        Motion.sample(
          state.target,
          state.from,
          (now - state.transitionStarted) / NANOS_PER_MILLI,
          (now - state.animationStarted) / NANOS_PER_MILLI
        )
      node.style = sample.style
      state.restyle(node)
      val isOver = sample.isFinished || !node.component.isShowing
      if (isOver) {
        state.timer?.stop()
      }
    }
    state.timer = Timer(FRAME_MILLIS) { tick() }
    tick()
    state.timer?.start()
  }
}

private class MotionState(
  val restyle: (UiNode) -> Unit
) {
  var target = Style()
  var from: Style? = null
  var transitionStarted = 0L
  var animationStarted = 0L
  var timer: Timer? = null
}
