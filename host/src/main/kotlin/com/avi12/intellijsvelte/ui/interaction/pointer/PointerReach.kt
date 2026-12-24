package com.avi12.intellijsvelte.ui.interaction.pointer

import com.avi12.intellijsvelte.ui.style.Interaction
import com.avi12.intellijsvelte.ui.style.PointerEvents
import java.awt.Component
import java.awt.Container
import javax.swing.JComponent

private const val REACH = "intellij-svelte.pointerReach"

/** Whether the pointer finds an element: what `pointer-events` and `interactivity` come to. */
internal enum class PointerReach {
  REACHED,

  /** What is under it gets the events, but for an element inside that asks for them. */
  THROUGH,
  INERT;

  companion object {
    /** Null when the stylesheets say nothing, which leaves a part of a component to the component. */
    fun of(interaction: Interaction): PointerReach? =
      when {
        interaction.isInert -> INERT
        interaction.pointerEvents == PointerEvents.NONE -> THROUGH
        interaction.pointerEvents == PointerEvents.AUTO -> REACHED
        else -> null
      }

    fun set(
      component: JComponent,
      reach: PointerReach?
    ) = component.putClientProperty(REACH, reach)
  }
}

/**
 * Whether the pointer finds this component at a point of it. A component asks it in `contains`, which is what Swing goes
 * by for events, the wheel and the cursor alike, so what is under it takes all three.
 */
internal fun JComponent.isPointerTarget(
  x: Int,
  y: Int
): Boolean =
  when (getClientProperty(REACH) as? PointerReach) {
    PointerReach.INERT -> false
    PointerReach.THROUGH -> hasTargetAt(x, y)
    else -> true
  }

private fun Container.hasTargetAt(
  x: Int,
  y: Int
): Boolean = components.any { it.isTargetInside(x - it.x, y - it.y) }

private fun Component.isTargetInside(
  x: Int,
  y: Int
): Boolean {
  val isOutside = !isVisible || x !in 0 until width || y !in 0 until height
  if (isOutside) {
    return false
  }
  return when ((this as? JComponent)?.getClientProperty(REACH) as? PointerReach) {
    // The element's own answer: a link is only where its text is
    PointerReach.REACHED -> contains(x, y)

    PointerReach.INERT -> false

    else -> (this as? Container)?.hasTargetAt(x, y) == true
  }
}
