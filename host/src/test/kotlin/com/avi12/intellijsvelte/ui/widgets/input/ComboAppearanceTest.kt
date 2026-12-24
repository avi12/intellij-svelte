package com.avi12.intellijsvelte.ui.widgets.input

import com.avi12.intellijsvelte.ui.OnUiThread
import com.avi12.intellijsvelte.ui.style.Interaction
import com.avi12.intellijsvelte.ui.style.NativeLook
import com.avi12.intellijsvelte.ui.style.Style
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import javax.swing.JButton
import javax.swing.JComboBox

@ExtendWith(OnUiThread::class)
class ComboAppearanceTest {
  private val box = JComboBox(arrayOf("One"))
  private val icon = PickerIcon(box)

  private fun isArrowShown(look: NativeLook?): Boolean {
    icon.apply(arrowOf(Style(interaction = Interaction(nativeLook = look))))
    return box.components
      .filterIsInstance<JButton>()
      .single()
      .isVisible
  }

  @Test
  fun `appearance none takes the arrow away, and base-select keeps it`() {
    assertEquals(
      listOf(true, false, true, true),
      listOf(null, NativeLook.NONE, NativeLook.BASE, null).map(::isArrowShown)
    )
  }
}
