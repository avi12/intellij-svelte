package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.ui.Tag
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.access.Accessibility
import com.avi12.intellijsvelte.ui.interaction.ElementInteraction
import com.avi12.intellijsvelte.ui.paint.BoxLook
import com.avi12.intellijsvelte.ui.paint.BoxPainter
import com.avi12.intellijsvelte.ui.paint.box.scaled
import com.avi12.intellijsvelte.ui.paint.effects.EffectsPainter
import com.avi12.intellijsvelte.ui.paint.effects.ElementPaint
import com.avi12.intellijsvelte.ui.style.box.BySide
import com.avi12.intellijsvelte.ui.style.box.SQUARE_FILL
import com.avi12.intellijsvelte.ui.style.box.isBackgroundElsewhere
import com.avi12.intellijsvelte.ui.style.effects.Affixes
import com.avi12.intellijsvelte.ui.style.effects.TextDisplay
import com.avi12.intellijsvelte.ui.text.OutsideMarker
import com.avi12.intellijsvelte.ui.text.TextAreaLines
import com.avi12.intellijsvelte.ui.text.TextViews
import com.avi12.intellijsvelte.ui.text.VerticalControls
import com.avi12.intellijsvelte.ui.text.VerticalPlace
import com.intellij.ui.components.ActionLink
import java.awt.Color
import javax.swing.AbstractButton
import javax.swing.JComponent
import javax.swing.JLabel
import javax.swing.JScrollPane
import javax.swing.JTable
import javax.swing.JTextArea
import javax.swing.JTextField
import javax.swing.JToggleButton
import javax.swing.JViewport
import javax.swing.SwingConstants

private const val ORIGINAL_ALIGNMENT = "intellij-svelte.originalAlignment"
private const val ORIGINAL_FILL = "intellij-svelte.originalFill"
private const val ORIGINAL_SELECTION = "intellij-svelte.originalSelection"

// Their widgets paint the box themselves, with a padding or a look of their own; a tab's box is its strip's
private val PAINT_OWN_BOX =
  setOf(
    Tag.PANEL,
    Tag.BUTTON,
    Tag.PROGRESS_BAR,
    Tag.TEXT_FIELD,
    Tag.PASSWORD_FIELD,
    Tag.NUMBER_FIELD,
    Tag.TEXT_AREA,
    Tag.TAB
  )

private data class Fill(
  val isOpaque: Boolean,
  val isContentFilled: Boolean
)

private data class Selection(
  val background: Color,
  val foreground: Color
)

/**
 * What any element takes from its style, by the kind of Swing component it is rather than by widget: the box,
 * what its parent paints around it, the shown text, `text-align`, `white-space` and a table's `::selection`. Each remembers the native value and gives it back.
 */
internal object ElementStyle {
  fun apply(node: UiNode) {
    val style = node.style
    val control = node.widget.control
    box(node, style)
    fill(node, style)
    // Generated content with a look of its own is put in where the text is drawn
    val isDrawn = TextViews.isNeeded(style)
    val affixes = Affixes(style.part(Part.BEFORE).content.orEmpty(), style.part(Part.AFTER).content.orEmpty())
    TextDisplay.apply(control, style.effects, affixes.takeIf { !isDrawn } ?: Affixes())
    TextViews.apply(control, style)
    Accessibility.updateGenerated(node)
    paintEffects(node, style)
    align(control, style.appearance.textAlign)
    VerticalPlace.apply(control, style.text.lines.vertical)
    VerticalControls.apply(control, style)
    if (control is JTextArea) {
      TextAreaLines.apply(control, style)
    }
    if (control is JTable) {
      selection(control, style.part(Part.SELECTION))
    }
    ElementInteraction.apply(node)
  }

  private fun box(
    node: UiNode,
    style: Style
  ) {
    if (node.tag in PAINT_OWN_BOX) {
      return
    }
    val box = BoxLook.from(style)
    val isUntouched = box.isDefault && !BoxPainter.hasPainted(node.component)
    if (!isUntouched) {
      BoxPainter.apply(node.component, box)
    }
  }

  // Where the parent paints the background, the element must not cover them with its own fill
  private fun fill(
    node: UiNode,
    style: Style
  ) {
    val isElsewhere = style.isBackgroundElsewhere(node.tag)
    val port = (node.component as? JScrollPane)?.viewport
    if (isElsewhere) {
      // A scroll otherwise moves the pixels there are, and the background with them
      port?.scrollMode = JViewport.SIMPLE_SCROLL_MODE
    }
    for (target in setOfNotNull(node.component, port, node.widget.control)) {
      val remembered = target.getClientProperty(ORIGINAL_FILL) as? Fill
      val isRememberedSet = remembered != null
      if (isElsewhere) {
        val isRememberedMissing = remembered == null
        if (isRememberedMissing) {
          val isFilled = (target as? AbstractButton)?.isContentAreaFilled == true
          target.putClientProperty(ORIGINAL_FILL, Fill(target.isOpaque, isFilled))
        }
        target.isOpaque = false
        (target as? AbstractButton)?.isContentAreaFilled = false
      } else if (isRememberedSet) {
        target.isOpaque = remembered.isOpaque || style.backgroundColor != null
        (target as? AbstractButton)?.isContentAreaFilled = remembered.isContentFilled
        target.putClientProperty(ORIGINAL_FILL, null)
      }
    }
  }

  private fun paintEffects(
    node: UiNode,
    style: Style
  ) {
    val control = node.widget.control
    val isTextOnly = control is JLabel || control is JToggleButton || control is ActionLink
    val margin = style.margin
    EffectsPainter.set(
      node.component,
      ElementPaint(
        effects = style.effects,
        marker = OutsideMarker.of(style),
        isTextOnly = isTextOnly,
        background = style.backgroundColor,
        isBoxPainted = style.isBackgroundElsewhere(node.tag),
        isOwnFill = node.tag in SQUARE_FILL,
        isPositioned = style.placement.isOutOfFlow,
        margin = BySide(margin.top, margin.right, margin.bottom, margin.left).map { scaled(it.toDouble()) }
      )
    )
  }

  private fun align(
    control: JComponent,
    align: TextAlign?
  ) {
    val remembered = control.getClientProperty(ORIGINAL_ALIGNMENT) as? Int
    val isUntouched = align == null && remembered == null
    if (isUntouched) {
      return
    }
    val current = alignmentOf(control) ?: return
    val original = remembered ?: current.also { control.putClientProperty(ORIGINAL_ALIGNMENT, it) }
    val next = align?.let(::swingAlignment) ?: original
    when (control) {
      is JTextField -> control.horizontalAlignment = next
      is JLabel -> control.horizontalAlignment = next
      is AbstractButton -> control.horizontalAlignment = next
    }
  }

  private fun alignmentOf(control: JComponent): Int? =
    when (control) {
      is JTextField -> control.horizontalAlignment
      is JLabel -> control.horizontalAlignment
      is AbstractButton -> control.horizontalAlignment
      else -> null
    }

  fun swingAlignment(align: TextAlign): Int =
    when (align) {
      TextAlign.START -> SwingConstants.LEADING
      TextAlign.CENTER -> SwingConstants.CENTER
      TextAlign.END -> SwingConstants.TRAILING
      TextAlign.LEFT -> SwingConstants.LEFT
      TextAlign.RIGHT -> SwingConstants.RIGHT
    }

  private fun selection(
    table: JTable,
    part: Style
  ) {
    val remembered = table.getClientProperty(ORIGINAL_SELECTION) as? Selection
    val isUntouched = part.color == null && part.backgroundColor == null && remembered == null
    if (isUntouched) {
      return
    }
    val original =
      remembered ?: Selection(table.selectionBackground, table.selectionForeground).also {
        table.putClientProperty(ORIGINAL_SELECTION, it)
      }
    table.selectionBackground = part.backgroundColor?.let { Color(it, true) } ?: original.background
    table.selectionForeground = part.color?.let { Color(it, true) } ?: original.foreground
  }
}
