package com.avi12.intellijsvelte.ui.layout

import java.awt.Container
import java.awt.Dimension
import java.awt.Insets

/**
 * What a panel answered when it was asked for its size, for as long as nothing in it changes: a change anywhere below
 * a panel makes it invalid, and an invalid one is laid out, which clears this, before it is valid again.
 */
internal class KeptSizes {
  private data class Question(
    val width: Int?,
    val isLeast: Boolean
  )

  private val answers = HashMap<Question, Dimension>()

  // A padding that is a share of the panel around follows that one's width, which leaves this panel valid
  private var edge: Insets? = null

  fun clear() = answers.clear()

  fun of(
    panel: Container,
    width: Int?,
    isLeast: Boolean,
    measure: () -> Dimension
  ): Dimension {
    if (!panel.isValid) {
      return measure()
    }
    val now = panel.insets
    val isOtherEdge = now != edge
    if (isOtherEdge) {
      clear()
      edge = now
    }
    // A caller may change the size it is given
    return Dimension(answers.getOrPut(Question(width, isLeast), measure))
  }
}
