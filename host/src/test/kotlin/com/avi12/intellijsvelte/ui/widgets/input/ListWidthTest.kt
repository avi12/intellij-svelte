package com.avi12.intellijsvelte.ui.widgets.input

import com.avi12.intellijsvelte.ui.OnUiThread
import com.intellij.ide.ui.laf.darcula.ui.DarculaComboBoxUI
import com.intellij.ui.components.JBList
import com.intellij.ui.components.JBScrollPane
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import java.awt.Dimension
import java.awt.IllegalComponentStateException
import java.awt.Insets
import java.awt.Toolkit
import javax.swing.DefaultComboBoxModel
import javax.swing.DefaultListCellRenderer
import javax.swing.JScrollPane
import javax.swing.JTextField
import javax.swing.ListCellRenderer
import javax.swing.SwingUtilities
import javax.swing.UIManager
import javax.swing.plaf.basic.BasicComboPopup

private const val PADDING = "ComboBox.padding"
private const val ROWS = 13
private val BOX = Dimension(260, 28)

/** The list of the IDE's own combo box look, sized as it opens under a box that a style made narrow. */
@ExtendWith(OnUiThread::class)
class ListWidthTest {
  @BeforeEach
  fun setPadding() {
    UIManager.put(PADDING, Insets(1, 6, 1, 6))
  }

  @AfterEach
  fun removePadding() {
    UIManager.put(PADDING, null)
  }

  /** The popup sizes its list and then asks where the box is on the screen, which a box in no window cannot say. */
  private fun openedList(text: String): BasicComboPopup {
    val row = DefaultListCellRenderer()
    val box = TruncationComboBox()
    box.setUI(DarculaComboBoxUI())
    box.renderer =
      ListCellRenderer { list, value, index, isSelected, hasFocus ->
        row.getListCellRendererComponent(list, value, index, isSelected, hasFocus)
      }
    box.model = DefaultComboBoxModel(Array(ROWS) { ComboChoice(text, null, null) })
    box.preferredSize = BOX
    box.size = BOX
    val popup = box.ui.getAccessibleChild(box, 0) as BasicComboPopup
    assertThrows(IllegalComponentStateException::class.java) { popup.show(box, 0, BOX.height) }
    return popup
  }

  private fun shownWidth(popup: BasicComboPopup) =
    SwingUtilities.getAncestorOfClass(JScrollPane::class.java, popup.list).preferredSize.width

  @Test
  fun `a list opens as wide as its widest row and scroll bar, in a box whose width is styled`() {
    val popup = openedList("Ursa, Female, Engaged, Mid-range voice, and words enough to be cut")
    val scroller = SwingUtilities.getAncestorOfClass(JScrollPane::class.java, popup.list) as JScrollPane
    val rows = popup.list.preferredSize.width
    assertTrue(rows > BOX.width)
    assertEquals(rows + scroller.verticalScrollBar.preferredSize.width, shownWidth(popup))
  }

  @Test
  fun `a list of short rows is as wide as its box`() {
    val popup = openedList("Ursa")
    assertEquals(BOX.width, shownWidth(popup) + popup.insets.left + popup.insets.right)
  }

  @Test
  fun `a list is never wider than the screen`() {
    val popup = openedList("Ursa ".repeat(2_000))
    val screen = Toolkit.getDefaultToolkit().screenSize.width
    assertEquals(screen, shownWidth(popup) + popup.insets.left + popup.insets.right)
  }

  private fun widthUnderField(text: String): Int {
    val field = JTextField().apply { size = BOX }
    val list = JBList(List(ROWS) { text })
    return widthUnder(field, list, JBScrollPane(list))
  }

  @Test
  fun `a field's suggestions are as wide as their widest row and scroll bar`() {
    val text = "Ursa, Female, Engaged, Mid-range voice, and words enough to be cut"
    val list = JBList(List(ROWS) { text })
    val scroller = JBScrollPane(list)
    val rows = list.preferredSize.width + scroller.verticalScrollBar.preferredSize.width
    assertTrue(rows > BOX.width)
    assertEquals(rows + scroller.insets.left + scroller.insets.right, widthUnderField(text))
  }

  @Test
  fun `a field's suggestions are never narrower than the field nor wider than the screen`() {
    val screen = Toolkit.getDefaultToolkit().screenSize.width
    assertEquals(listOf(BOX.width, screen), listOf("Ursa", "Ursa ".repeat(2_000)).map(::widthUnderField))
  }
}
