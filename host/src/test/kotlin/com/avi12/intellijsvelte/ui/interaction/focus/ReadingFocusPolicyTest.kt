package com.avi12.intellijsvelte.ui.interaction.focus

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.ui.style.Style
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import javax.swing.JButton
import javax.swing.JPanel

class ReadingFocusPolicyTest {
  private fun style(json: String) = Style.parse(JsonReader(json).readDocument())

  // Three buttons, one, two and three in the markup, laid out as three over one beside two
  private val places = listOf(0 to 20, 50 to 20, 0 to 0)

  private fun orderOf(
    panel: String,
    vararg styles: String = arrayOf("{}", "{}", "{}")
  ): List<String> {
    val container = JPanel(null)
    val children =
      places.mapIndexed { index, (x, y) ->
        val button = JButton("${index + 1}").apply { setBounds(x, y, 40, 15) }
        container.add(button)
        ReadChild(button, style(styles[index]))
      }
    ReadingFocusPolicy.apply(container, style(panel), children)
    val policy = container.focusTraversalPolicy as ReadingFocusPolicy
    return policy.inOrder().map { (it.component as JButton).text }
  }

  @Test
  fun `the flow says which child is read first`() {
    assertEquals(listOf("1", "2", "3"), orderOf("""{"readingFlow":"source-order"}"""))
    assertEquals(listOf("3", "1", "2"), orderOf("""{"readingFlow":"grid-rows","display":"grid"}"""))
    assertEquals(listOf("3", "1", "2"), orderOf("""{"readingFlow":"grid-columns","display":"grid"}"""))
    assertEquals(listOf("3", "2", "1"), orderOf("""{"readingFlow":"flex-visual","display":"flex","direction":"rtl"}"""))
  }

  @Test
  fun `the order of the layout and a rank of its own move a child`() {
    val ordered = arrayOf("""{"order":1}""", "{}", "{}")
    assertEquals(listOf("2", "3", "1"), orderOf("""{"readingFlow":"flex-flow"}""", *ordered))
    val ranked = arrayOf("{}", "{}", """{"readingOrder":-1}""")
    assertEquals(listOf("3", "1", "2"), orderOf("""{"readingFlow":"source-order"}""", *ranked))
  }

  @Test
  fun `a panel that says nothing keeps the order of the IDE`() {
    val container = JPanel(null)
    ReadingFocusPolicy.apply(container, style("{}"), emptyList())
    assertEquals(false, container.isFocusTraversalPolicyProvider)
  }
}
