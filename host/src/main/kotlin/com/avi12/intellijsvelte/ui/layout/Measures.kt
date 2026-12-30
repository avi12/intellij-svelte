package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.style.SizedByStyle
import com.avi12.intellijsvelte.ui.style.fields.isContentSized
import com.avi12.intellijsvelte.ui.style.isSizedByStyle
import com.avi12.intellijsvelte.ui.text.TextMeasures
import java.awt.Component
import java.awt.Container
import java.awt.Dimension
import javax.swing.AbstractButton
import javax.swing.JComponent
import javax.swing.JTextArea
import javax.swing.plaf.TextUI
import javax.swing.text.View

/** A component whose height follows from its width (text that wraps), asked without giving it that width first. */
internal interface HeightForWidth {
  fun heightAt(width: Int): Int
}

/** A layout that measures its children with the answers of the pass it is asked in, so a panel around it does too. */
internal interface MeasuredLayout {
  /** The size of [parent] in a [width], or as wide as it likes when that is null. */
  fun sizeIn(
    parent: Container,
    width: Int?,
    measures: Measures
  ): Dimension

  /** The least [parent] can be squeezed to. */
  fun leastIn(
    parent: Container,
    width: Int?,
    measures: Measures
  ): Dimension
}

/**
 * What components ask for by their content alone, whatever their styles say, each asked once in one layout pass: a
 * panel in a panel is measured through its own layout with the same answers, so depth costs nothing.
 */
internal class Measures {
  private val natural = HashMap<Component, Dimension>()
  private val least = HashMap<Component, Dimension>()
  private val natureAt = HashMap<Pair<Component, Int>, Int>()
  private val leastAt = HashMap<Pair<Component, Int>, Int>()

  /** With as much width as it likes. */
  fun naturalOf(component: Component): Dimension =
    natural.getOrPut(component) {
      component.sizeIn(null) ?: Unstyled.preferred(component)
    }

  /** The least it can be squeezed to. */
  fun leastOf(component: Component): Dimension =
    least.getOrPut(component) {
      component.leastIn(null) ?: Unstyled.minimum(component)
    }

  fun heightAt(
    component: Component,
    width: Int
  ): Int =
    natureAt.getOrPut(component to width) {
      component.sizeIn(width)?.height
        ?: wrappedHeight(component, width)
        ?: naturalOf(component).height
    }

  // Swing lays text out for the first time when it is asked for its size, and only then takes a width
  private fun wrappedHeight(
    component: Component,
    width: Int
  ): Int? = naturalOf(component).let { Unstyled.wrappedHeight(component, width) }

  fun leastHeightAt(
    component: Component,
    width: Int
  ): Int =
    leastAt.getOrPut(component to width) {
      component.leastIn(width)?.height
        ?: wrappedHeight(component, width)
        ?: leastOf(component).height
    }

  /** How far the first or the last line of text of a component of this size is below its top; null when it has none. */
  fun baselineOf(
    component: Component,
    width: Int,
    height: Int,
    isLast: Boolean
  ): Int? {
    val flex = component.flex()
    val isLeaf = flex == null
    if (isLeaf) {
      val own = component.getBaseline(width, height).takeIf { it >= 0 }
      return TextMeasures.baselineAt(component, Dimension(width, height), isLast) ?: own
    }
    val edge = (component as Container).insets
    val content = Dimension(component.contentWidth(width), (height - edge.total(false)).coerceAtLeast(0))
    return flex.arrangementOf(component, this).baselineAt(content, isLast)?.let { it + edge.top }
  }

  private fun Component.sizeIn(width: Int?): Dimension? =
    flex()?.measure(this as Container, width, this@Measures)
      ?: measured()?.sizeIn(this as Container, width, this@Measures)

  private fun Component.leastIn(width: Int?): Dimension? =
    flex()?.least(this as Container, width, this@Measures)
      ?: measured()?.leastIn(this as Container, width, this@Measures)

  private fun Component.measured() = (this as? Container)?.layout as? MeasuredLayout

  // A button with nothing inside is its text and icon, which its look and feel measures
  private fun Component.flex(): FlexLayout? {
    val isBareButton = this is AbstractButton && componentCount == 0
    return ((this as? Container)?.layout as? FlexLayout).takeIf { !isBareButton }
  }
}

/** The sizes a component has without the ones a style set on it. */
private object Unstyled {
  fun preferred(component: Component): Dimension {
    if (component is SizedByStyle) {
      return component.naturalSize()
    }
    if (!component.isStyled()) {
      return component.preferredSize
    }
    val styled = component.preferredSize
    component.preferredSize = null
    return component.preferredSize.also { component.preferredSize = styled }
  }

  fun minimum(component: Component): Dimension {
    if (component is SizedByStyle) {
      return component.naturalMinimum()
    }
    if (!component.isStyled()) {
      return component.minimumSize
    }
    val styled = component.minimumSize
    component.minimumSize = null
    return component.minimumSize.also { component.minimumSize = styled }
  }

  private fun Component.isStyled() = (this as? JComponent)?.isSizedByStyle == true

  /** The height of text that wraps at [width], or null for a component whose height does not follow from its width. */
  fun wrappedHeight(
    component: Component,
    width: Int
  ): Int? =
    when (component) {
      is HeightForWidth -> component.heightAt(width)
      is JTextArea -> component.textHeightAt(width).takeIf { component.lineWrap }
      else -> TextMeasures.heightAt(component, width)
    }
}

/** How tall the text of an area is in a [width], and no less than the rows it is told to have. */
internal fun JTextArea.textHeightAt(width: Int): Int {
  val edge = insets
  val view = (ui as TextUI).getRootView(this)
  view.setSize((width - edge.left - edge.right).coerceAtLeast(1).toFloat(), Int.MAX_VALUE.toFloat())
  val rowHeight = getFontMetrics(font).height
  val least = rowHeight * rows.takeIf { !isContentSized }.orOne()
  return maxOf(view.getPreferredSpan(View.Y_AXIS).toInt(), least) + edge.top + edge.bottom
}

private fun Int?.orOne() = this ?: 1
