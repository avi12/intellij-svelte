package com.avi12.intellijsvelte.dev

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class ContributionTest {
  private val toolWindow =
    Contribution(
      kind = ContributionKind.EXTENSION,
      xml = """<toolWindow id="Hello" anchor="right"/>""",
      isStatic = false,
      point = "com.intellij.toolWindow"
    )
  private val movedToolWindow = toolWindow.copy(xml = """<toolWindow id="Hello" anchor="left"/>""")
  private val action = Contribution(ContributionKind.ACTION, """<action id="Greet" class="x.A"/>""", false)
  private val parser =
    Contribution(
      kind = ContributionKind.EXTENSION,
      xml = """<lang.parserDefinition language="Foo"/>""",
      isStatic = true,
      point = "com.intellij.lang.parserDefinition",
      isDynamic = false
    )

  @Test
  fun `reads the contributions the build listed and skips an entry of no kind it knows`() {
    val document =
      JsonReader(
        """{"contributions":[""" +
          """{"kind":"extension","xml":"<x/>","isStatic":true,"point":"com.intellij.x","area":"project"},""" +
          """{"kind":"module","xml":"<y/>"}]}"""
      ).readDocument()
    assertEquals(
      listOf(Contribution(ContributionKind.EXTENSION, "<x/>", true, "com.intellij.x", "project")),
      readContributions(document)
    )
  }

  @Test
  fun `a contribution whose resource file changed is registered again`() {
    val read = toolWindow.copy(resourceStamp = "one")
    val edited = toolWindow.copy(resourceStamp = "two")
    val change = planContributions(emptySet(), listOf(read.key), listOf(read), listOf(edited))
    assertEquals(listOf(read.key), change.disposed)
    assertEquals(listOf(edited), change.registered)
  }

  @Test
  fun `at start registers what the jar does not hold, and nothing of what it does`() {
    val change = planContributions(setOf(parser.key), emptyList(), emptyList(), listOf(toolWindow, parser, action))
    assertEquals(listOf(toolWindow, action), change.registered)
    assertEquals(emptyList<String>(), change.disposed + change.notes)
  }

  @Test
  fun `a changed element is disposed and registered again, a removed one only disposed, the rest left alone`() {
    val registered = listOf(toolWindow.key, action.key)
    val change = planContributions(emptySet(), registered, listOf(toolWindow, action), listOf(movedToolWindow))
    assertEquals(listOf(action.key, toolWindow.key), change.disposed)
    assertEquals(listOf(movedToolWindow), change.registered)
  }

  @Test
  fun `a static element that changes is registered by the host, with a note on both the new and the old one`() {
    val changed = parser.copy(xml = """<lang.parserDefinition language="Bar"/>""")
    val change = planContributions(setOf(parser.key), emptyList(), listOf(parser), listOf(changed))
    assertEquals(listOf(changed), change.registered)
    assertEquals(2, change.notes.size)
    assertEquals("com.intellij.toolWindow Hello", toolWindow.label)
  }

  @Test
  fun `reads the first rule of an order and nothing it cannot state`() {
    assertEquals(OrderRule.After("Position"), orderRuleOf("after Position, before Encoding"))
    assertEquals(OrderRule.First, orderRuleOf(" FIRST "))
    assertEquals(null, orderRuleOf("before"))
    assertEquals(null, orderRuleOf("somewhere"))
  }

  @Test
  fun `a theme added while the IDE runs is registered with no note, since its point is dynamic`() {
    val theme =
      Contribution(
        kind = ContributionKind.EXTENSION,
        xml = """<themeProvider id="ember" path="/themes/ember.theme.json"/>""",
        isStatic = true,
        point = "com.intellij.themeProvider"
      )
    val change = planContributions(emptySet(), emptyList(), emptyList(), listOf(theme))
    assertEquals(listOf(theme), change.registered)
    assertEquals(emptyList<String>(), change.notes)
  }
}
