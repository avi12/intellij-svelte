package com.avi12.intellijsvelte.ui.style.fields

import com.avi12.intellijsvelte.ui.OnUiThread
import com.avi12.intellijsvelte.ui.paint.SharePadding
import com.avi12.intellijsvelte.ui.style.BoxStyle
import com.avi12.intellijsvelte.ui.style.Size
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.box.BySide
import com.avi12.intellijsvelte.ui.style.length.Length
import com.avi12.intellijsvelte.ui.widgets.input.ComboChoice
import com.avi12.intellijsvelte.ui.widgets.input.TextAreaPane
import com.avi12.intellijsvelte.ui.widgets.input.TruncationComboBox
import com.intellij.ui.components.JBTextArea
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import java.awt.Insets
import javax.swing.DefaultComboBoxModel
import javax.swing.JPanel
import javax.swing.JTextField
import javax.swing.border.EmptyBorder

@ExtendWith(OnUiThread::class)
class FieldSizerTest {
  private val content = Style(box = BoxStyle(fieldSizing = FieldSizing.CONTENT))
  private val fixed = Style(box = BoxStyle(fieldSizing = FieldSizing.FIXED))

  @Test
  fun `a field follows its text, or keeps the width the web gives it`() {
    val field = JTextField(30).also { JPanel().add(it) }
    val natural = field.preferredSize.width
    FieldSizer.apply(field, field, content)
    val empty = field.preferredSize.width
    field.text = "some words"
    assertTrue(field.preferredSize.width in empty + 1 until natural, "${field.preferredSize.width}")
    FieldSizer.apply(field, field, Style())
    assertEquals(natural, field.preferredSize.width)
    val bare = JTextField().also { FieldSizer.apply(it, it, fixed) }
    assertEquals(JTextField(20).preferredSize.width, bare.preferredSize.width)
  }

  @Test
  fun `a text area is as wide as its longest line and as tall as its text at a width`() {
    val area = JBTextArea("a longer line than the other\nshort").apply { lineWrap = true }
    val pane = TextAreaPane(area)
    area.rows = 9
    val fixedHeight = pane.heightAt(300)
    FieldSizer.apply(pane, area, content)
    val natural = pane.preferredSize
    assertTrue(natural.height < fixedHeight, "$natural and not $fixedHeight")
    assertTrue(pane.heightAt(natural.width / 2) > pane.heightAt(natural.width))
  }

  @Test
  fun `a combo box is as wide as the chosen item`() {
    val choices = listOf("a", "a much longer choice").map { ComboChoice(it, null, null) }
    val box = TruncationComboBox().apply { model = DefaultComboBoxModel(choices.toTypedArray()) }
    val widest = box.preferredSize.width
    FieldSizer.apply(box, box, content)
    assertTrue(box.preferredSize.width < widest)
    box.selectedIndex = 1
    assertEquals(widest, box.preferredSize.width)
  }

  @Test
  fun `a share of a padding is of the width around the component`() {
    val child = JPanel().apply { border = EmptyBorder(1, 2, 3, 4) }
    val around = JPanel().apply { border = EmptyBorder(0, 10, 0, 10) }
    around.add(child)
    around.setSize(120, 50)
    val share = Size.Fixed(Length.Linear(0.0, 10.0))
    SharePadding.apply(child, BySide(share, null, null, share))
    SharePadding.apply(child, BySide(share, null, null, share))
    assertEquals(Insets(11, 12, 3, 4), child.insets)
    SharePadding.apply(child, BoxStyle().padding)
    assertEquals(Insets(1, 2, 3, 4), child.insets)
  }
}
