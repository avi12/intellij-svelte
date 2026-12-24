package com.avi12.intellijsvelte.ui.interaction.pointer

import com.intellij.ui.JBSplitter
import com.intellij.ui.SearchTextField
import com.intellij.ui.components.ActionLink
import com.intellij.ui.components.JBCheckBox
import com.intellij.ui.components.JBPasswordField
import com.intellij.ui.components.JBRadioButton
import com.intellij.ui.components.JBTabbedPane
import com.intellij.ui.components.fields.ExtendableTextField
import com.intellij.util.ui.AsyncProcessIcon
import java.awt.LayoutManager
import java.awt.event.ActionEvent
import javax.swing.JPanel
import javax.swing.JProgressBar
import javax.swing.JSeparator
import javax.swing.JSlider
import javax.swing.JSpinner
import javax.swing.SpinnerModel

// Swing asks each component where the pointer finds it, and only a subclass can answer: the platform's components a
// widget shows, each with that one answer. Components of this host's own answer in their own class.

internal class PointedLink(
  onClick: (ActionEvent) -> Unit
) : ActionLink("", onClick) {
  override fun contains(
    x: Int,
    y: Int
  ): Boolean = isPointerTarget(x, y) && super.contains(x, y)
}

internal class PointedCheckBox : JBCheckBox() {
  override fun contains(
    x: Int,
    y: Int
  ): Boolean = isPointerTarget(x, y) && super.contains(x, y)
}

internal class PointedRadioButton : JBRadioButton() {
  override fun contains(
    x: Int,
    y: Int
  ): Boolean = isPointerTarget(x, y) && super.contains(x, y)
}

internal class PointedTextField : ExtendableTextField() {
  override fun contains(
    x: Int,
    y: Int
  ): Boolean = isPointerTarget(x, y) && super.contains(x, y)
}

internal class PointedPasswordField : JBPasswordField() {
  override fun contains(
    x: Int,
    y: Int
  ): Boolean = isPointerTarget(x, y) && super.contains(x, y)
}

internal class PointedSpinner(
  model: SpinnerModel
) : JSpinner(model) {
  override fun contains(
    x: Int,
    y: Int
  ): Boolean = isPointerTarget(x, y) && super.contains(x, y)
}

internal class PointedSearchField : SearchTextField(true) {
  override fun contains(
    x: Int,
    y: Int
  ): Boolean = isPointerTarget(x, y) && super.contains(x, y)
}

internal class PointedSlider : JSlider() {
  override fun contains(
    x: Int,
    y: Int
  ): Boolean = isPointerTarget(x, y) && super.contains(x, y)
}

internal class PointedSeparator : JSeparator() {
  override fun contains(
    x: Int,
    y: Int
  ): Boolean = isPointerTarget(x, y) && super.contains(x, y)
}

internal class PointedProgressBar(
  steps: Int
) : JProgressBar(0, steps) {
  override fun contains(
    x: Int,
    y: Int
  ): Boolean = isPointerTarget(x, y) && super.contains(x, y)
}

internal class PointedSpinnerIcon(
  name: String
) : AsyncProcessIcon(name) {
  override fun contains(
    x: Int,
    y: Int
  ): Boolean = isPointerTarget(x, y) && super.contains(x, y)
}

internal class PointedSplitter(
  proportion: Float
) : JBSplitter(false, proportion) {
  override fun contains(
    x: Int,
    y: Int
  ): Boolean = isPointerTarget(x, y) && super.contains(x, y)
}

internal class PointedTabbedPane : JBTabbedPane() {
  override fun contains(
    x: Int,
    y: Int
  ): Boolean = isPointerTarget(x, y) && super.contains(x, y)
}

/** A see-through panel around the parts of one widget. */
internal class PointedPanel(
  layout: LayoutManager
) : JPanel(layout) {
  init {
    isOpaque = false
  }

  override fun contains(
    x: Int,
    y: Int
  ): Boolean = isPointerTarget(x, y) && super.contains(x, y)
}
