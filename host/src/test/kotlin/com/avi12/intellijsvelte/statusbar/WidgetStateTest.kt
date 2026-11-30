package com.avi12.intellijsvelte.statusbar

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class WidgetStateTest {
  private fun WidgetState.updatedByText(text: String): WidgetState = updatedBy(JsonReader(text).readDocument())

  @Test
  fun `an update changes only the parts it sends`() {
    val state = WidgetState(text = "a", tooltip = "tip").updatedByText("""{"widgetId":"w","text":"b"}""")
    assertEquals(WidgetState(text = "b", tooltip = "tip"), state)
  }

  @Test
  fun `a part sent as null is cleared`() {
    val state = WidgetState(text = "a", tooltip = "tip").updatedByText("""{"widgetId":"w","tooltip":null}""")
    assertEquals(WidgetState(text = "a", tooltip = null), state)
  }

  @Test
  fun `visibility is kept until the app changes it`() {
    val hidden = WidgetState().updatedByText("""{"widgetId":"w","isVisible":false}""")
    assertEquals(false, hidden.isVisible)
    assertEquals(false, hidden.updatedByText("""{"widgetId":"w","text":"x"}""").isVisible)
  }
}
