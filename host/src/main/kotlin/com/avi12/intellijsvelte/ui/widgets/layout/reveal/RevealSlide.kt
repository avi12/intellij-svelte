package com.avi12.intellijsvelte.ui.widgets.layout.reveal

import com.avi12.intellijsvelte.ui.style.motion.FrameRider
import com.avi12.intellijsvelte.ui.style.motion.MotionFrames
import com.avi12.intellijsvelte.ui.style.motion.transition.Transition
import javax.swing.JComponent

/** Moves the share of a reveal that is in view, on the clock of everything else that moves. */
internal class RevealSlide(
  private val box: JComponent,
  private val show: (Double) -> Unit
) : FrameRider {
  private data class Run(
    val from: Double,
    val target: Double,
    val motion: Transition,
    val started: Double? = null
  )

  private var run: Run? = null

  fun start(
    from: Double,
    target: Double,
    motion: Transition
  ) {
    run = Run(from, target, motion)
    MotionFrames.ride(this, 0.0)
  }

  fun stop() {
    run = null
    MotionFrames.leave(this)
  }

  override fun frame(now: Double): Double? {
    val current = run ?: return null
    // Time starts with the first frame: the layout of what comes into view is over by then, and skips none of the slide
    val started = current.started ?: now
    val elapsed = now - started
    val isOver = current.motion.isDoneAt(elapsed) || !box.isShowing
    if (isOver) {
      run = null
      show(current.target)
      return null
    }
    run = current.copy(started = started)
    // A curve may overshoot, and a box has no height under zero
    val share = current.from + (current.target - current.from) * current.motion.progressAt(elapsed)
    show(share.coerceAtLeast(0.0))
    return 0.0
  }
}
