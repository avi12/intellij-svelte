package com.avi12.intellijsvelte.ui.widgets.layout.reveal

import com.avi12.intellijsvelte.ui.layout.MeasuredLayout
import com.avi12.intellijsvelte.ui.layout.Measures
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.bounded
import com.avi12.intellijsvelte.ui.style.leastOf
import java.awt.Component
import java.awt.Container
import java.awt.Dimension
import java.awt.LayoutManager
import kotlin.math.roundToInt

/** Gives the one child its whole height and the box the share of it that is in view. */
internal class RevealLayout(
  private val share: () -> Double
) : LayoutManager,
  MeasuredLayout {
  /** The style of the child, whose sizes the measures leave out. */
  var childStyle: () -> Style? = { null }

  override fun sizeIn(
    parent: Container,
    width: Int?,
    measures: Measures
  ): Dimension {
    val child = parent.components.firstOrNull() ?: return Dimension()
    val held = width?.let { given -> Dimension(given, shownOf { heightOf(child, given, measures) }) }
    return held ?: naturalOf(child, measures)
  }

  // It may be as narrow as its child, and never cuts more off its height than what is not in view yet
  override fun leastIn(
    parent: Container,
    width: Int?,
    measures: Measures
  ): Dimension {
    val child = parent.components.firstOrNull() ?: return Dimension()
    val least = measures.leastOf(child)
    return Dimension((childStyle()?.leastOf(least) ?: least).width, sizeIn(parent, width, measures).height)
  }

  override fun preferredLayoutSize(parent: Container): Dimension {
    val measures = Measures()
    val natural = sizeIn(parent, null, measures)
    val isUnlaid = parent.width <= 0
    val held = natural.takeIf { isUnlaid } ?: sizeIn(parent, parent.width, measures)
    return natural.takeIf { it.height == held.height } ?: held
  }

  override fun minimumLayoutSize(parent: Container): Dimension = preferredLayoutSize(parent)

  override fun layoutContainer(parent: Container) {
    val child = parent.components.firstOrNull() ?: return
    val isInView = child.isVisible
    if (isInView) {
      child.setBounds(0, 0, parent.width, heightOf(child, parent.width, Measures()))
    }
  }

  override fun addLayoutComponent(
    name: String?,
    comp: Component
  ) = Unit

  override fun removeLayoutComponent(comp: Component) = Unit

  private fun naturalOf(
    child: Component,
    measures: Measures
  ): Dimension {
    val natural = bounded(measures.naturalOf(child), childStyle())
    return Dimension(natural.width, shownOf { natural.height })
  }

  // A closed one has no height at any width, so its child is not asked
  private fun shownOf(height: () -> Int): Int = share().takeIf { it > 0 }?.let { (height() * it).roundToInt() } ?: 0

  private fun heightOf(
    child: Component,
    width: Int,
    measures: Measures
  ): Int = bounded(Dimension(width, measures.heightAt(child, width)), childStyle()).height
}
