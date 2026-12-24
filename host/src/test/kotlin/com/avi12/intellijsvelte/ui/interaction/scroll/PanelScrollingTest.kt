package com.avi12.intellijsvelte.ui.interaction.scroll

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.ui.OnUiThread
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.widgets.layout.PanelWidget
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import javax.swing.JScrollPane

@ExtendWith(OnUiThread::class)
class PanelScrollingTest {
  @Test
  fun `a panel that scrolls takes what its style says of scrolling`() {
    val widget = PanelWidget()
    val style =
      """{"overflowY":"auto","overscrollY":"contain","scrollbarGutter":"stable",
      "scrollSnapType":["y","mandatory"]}"""
    widget.styleChanged(Style.parse(JsonReader(style).readDocument()))
    val area =
      widget.component.components
        .filterIsInstance<ScrollArea>()
        .single()
    assertTrue(area.scrolling.isContainedDown && area.scrolling.snapType?.isDown == true)
    assertEquals(JScrollPane.VERTICAL_SCROLLBAR_ALWAYS, area.verticalScrollBarPolicy)
  }
}
