package com.avi12.intellijsvelte.ui.widgets.input

import com.avi12.intellijsvelte.ui.paint.TextLook
import com.intellij.icons.AllIcons
import com.intellij.openapi.ui.popup.JBPopup
import com.intellij.openapi.ui.popup.JBPopupFactory
import com.intellij.ui.CollectionListModel
import com.intellij.ui.DocumentAdapter
import com.intellij.ui.ScrollingUtil
import com.intellij.ui.components.JBList
import com.intellij.ui.components.JBScrollPane
import com.intellij.ui.components.fields.ExtendableTextComponent
import com.intellij.ui.components.fields.ExtendableTextField
import java.awt.Color
import java.awt.Dimension
import java.awt.event.FocusAdapter
import java.awt.event.FocusEvent
import java.awt.event.KeyAdapter
import java.awt.event.KeyEvent
import java.awt.event.MouseAdapter
import java.awt.event.MouseEvent
import javax.swing.ListSelectionModel
import javax.swing.SwingUtilities
import javax.swing.event.DocumentEvent

private const val VISIBLE_ROWS = 10

/** The items that hold [typed] anywhere, ignoring case; every item for blank text or text that is an item. */
internal fun matching(
  items: List<String>,
  typed: String
): List<String> {
  val isNarrowing = typed.isNotBlank() && typed !in items
  return if (isNarrowing) {
    items.filter { it.contains(typed.trim(), ignoreCase = true) }
  } else {
    items
  }
}

/**
 * Auto completion for [field]: a list under it of the [items] that hold what is typed. The list never takes the
 * keyboard, so typing carries on in the field; the arrows move in it, Enter or a click chooses, Escape closes it.
 * Text left that is no item goes back to what it was when the field got the keyboard.
 */
internal class FieldSuggestions(
  private val field: ExtendableTextField,
  private val onChoose: () -> Unit
) {
  var items: List<String> = emptyList()

  private val model = CollectionListModel<String>()
  private val list = JBList(model)
  private val ownBackground = list.background
  private val ownForeground = list.foreground
  private val ownSelectionBackground = list.selectionBackground
  private val ownSelectionForeground = list.selectionForeground
  private var popup: JBPopup? = null
  private var isWriting = false
  private var accepted = ""

  init {
    list.selectionMode = ListSelectionModel.SINGLE_SELECTION
    list.isFocusable = false
    // The arrow of a dropdown, which lists everything whatever the box says
    field.addExtension(
      ExtendableTextComponent.Extension.create(AllIcons.General.ArrowDown, null) {
        val isOpen = popup?.isVisible == true
        if (isOpen) {
          close()
        } else {
          field.requestFocusInWindow()
          SwingUtilities.invokeLater { suggest(isEverything = true) }
        }
      }
    )
    list.addMouseListener(
      object : MouseAdapter() {
        override fun mouseReleased(event: MouseEvent) = choose()
      }
    )
    field.document.addDocumentListener(
      object : DocumentAdapter() {
        override fun textChanged(event: DocumentEvent) {
          val isTypedByUser = !isWriting && field.isFocusOwner
          if (isTypedByUser) {
            SwingUtilities.invokeLater { suggest() }
          }
        }
      }
    )
    field.addKeyListener(
      object : KeyAdapter() {
        override fun keyPressed(event: KeyEvent) = pressed(event)
      }
    )
    field.addMouseListener(
      object : MouseAdapter() {
        override fun mouseClicked(event: MouseEvent) = suggest()
      }
    )
    field.addFocusListener(
      object : FocusAdapter() {
        override fun focusGained(event: FocusEvent) {
          accepted = field.text
          SwingUtilities.invokeLater(field::selectAll)
        }

        override fun focusLost(event: FocusEvent) {
          close()
          if (field.text !in items) {
            write(accepted)
          }
        }
      }
    )
  }

  /** Paints the list as the stylesheet paints the field: its colors, and those of its `::selection`. */
  fun paint(
    background: Int?,
    foreground: Int?,
    selection: TextLook
  ) {
    fun color(
      argb: Int?,
      own: Color
    ) = argb?.let { Color(it, true) } ?: own
    list.background = color(background, ownBackground)
    list.foreground = color(foreground, ownForeground)
    list.selectionBackground = color(selection.selectionBackground, ownSelectionBackground)
    list.selectionForeground = color(selection.selectionForeground, ownSelectionForeground)
  }

  private fun pressed(event: KeyEvent) {
    val isOpen = popup?.isVisible == true
    val isOurs =
      when (event.keyCode) {
        KeyEvent.VK_DOWN -> true
        KeyEvent.VK_UP, KeyEvent.VK_ENTER, KeyEvent.VK_ESCAPE -> isOpen
        else -> false
      }
    if (!isOurs) {
      return
    }
    when (event.keyCode) {
      KeyEvent.VK_DOWN -> moveDownOrSuggest(isOpen)
      KeyEvent.VK_UP -> ScrollingUtil.moveUp(list, 0)
      KeyEvent.VK_ENTER -> choose()
      else -> close()
    }
    event.consume()
  }

  private fun moveDownOrSuggest(isOpen: Boolean) {
    if (isOpen) {
      ScrollingUtil.moveDown(list, 0)
    } else {
      suggest()
    }
  }

  private fun suggest(isEverything: Boolean = false) {
    close()
    val found =
      if (isEverything) {
        items
      } else {
        matching(items, field.text)
      }
    val isNothingToShow = found.isEmpty() || !field.isShowing
    if (isNothingToShow) {
      return
    }
    model.replaceAll(found)
    list.visibleRowCount = found.size.coerceAtMost(VISIBLE_ROWS)
    list.selectedIndex = found.indexOf(field.text).coerceAtLeast(0)
    val pane = JBScrollPane(list)
    pane.preferredSize = Dimension(widthUnder(field, list, pane), pane.preferredSize.height)
    val next =
      JBPopupFactory
        .getInstance()
        .createComponentPopupBuilder(pane, null)
        .setRequestFocus(false)
        .setFocusable(false)
        .setCancelOnClickOutside(true)
        .createPopup()
    popup = next
    next.showUnderneathOf(field)
    list.ensureIndexIsVisible(list.selectedIndex)
  }

  private fun choose() {
    val chosen = list.selectedValue ?: return
    close()
    accepted = chosen
    write(chosen)
    onChoose()
  }

  private fun write(text: String) {
    isWriting = true
    field.text = text
    isWriting = false
  }

  private fun close() {
    popup?.cancel()
    popup = null
  }
}
