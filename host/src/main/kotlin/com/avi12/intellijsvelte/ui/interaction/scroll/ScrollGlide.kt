package com.avi12.intellijsvelte.ui.interaction.scroll

import com.intellij.util.ui.accessibility.ScreenReader
import javax.swing.JScrollBar
import javax.swing.Timer
import kotlin.math.roundToInt

private const val TIMER = "intellij-svelte.glide"
private const val FRAME_MILLIS = 15
private const val DURATION_MILLIS = 250.0
private const val NANOS_PER_MILLI = 1_000_000.0

/** Moves a scroll bar to a place, at once or as `scroll-behavior: smooth` does. */
internal object ScrollGlide {
  fun to(
    bar: JScrollBar,
    target: Int,
    isSmooth: Boolean
  ) {
    stop(bar)
    val goal = target.coerceIn(bar.minimum, maxOf(bar.minimum, bar.maximum - bar.visibleAmount))
    val from = bar.value
    val isImmediate = !isSmooth || goal == from || !bar.isShowing || ScreenReader.isActive()
    if (isImmediate) {
      bar.model.value = goal
      return
    }
    val started = System.nanoTime()
    val timer =
      Timer(FRAME_MILLIS) {
        // The user holds the thumb now
        if (bar.valueIsAdjusting) {
          stop(bar)
          return@Timer
        }
        val elapsed = (System.nanoTime() - started) / NANOS_PER_MILLI
        // The model, for the platform's own bar moves to a value it is given on a timer of its own
        bar.model.value = placeAt(from, goal, elapsed)
        val isOver = elapsed >= DURATION_MILLIS || !bar.isShowing
        if (isOver) {
          stop(bar)
        }
      }
    bar.putClientProperty(TIMER, timer)
    timer.start()
  }

  fun stop(bar: JScrollBar) {
    (bar.getClientProperty(TIMER) as? Timer)?.stop()
    bar.putClientProperty(TIMER, null)
  }

  fun isGliding(bar: JScrollBar): Boolean = bar.getClientProperty(TIMER) != null

  /** Where the bar is [elapsed] milliseconds after it left [from]: fast at first, slowing down to [goal]. */
  fun placeAt(
    from: Int,
    goal: Int,
    elapsed: Double
  ): Int {
    val left = 1 - (elapsed / DURATION_MILLIS).coerceIn(0.0, 1.0)
    return (goal + (from - goal) * left * left * left).roundToInt()
  }
}
