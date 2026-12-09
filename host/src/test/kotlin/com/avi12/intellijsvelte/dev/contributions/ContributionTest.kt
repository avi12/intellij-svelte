package com.avi12.intellijsvelte.dev.contributions

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotEquals
import org.junit.jupiter.api.Assertions.assertTrue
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
  private val theme =
    Contribution(
      kind = ContributionKind.EXTENSION,
      xml = """<themeProvider id="ember" path="/themes/ember.theme.json"/>""",
      isStatic = true,
      point = "com.intellij.themeProvider"
    )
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
    val change = planContributions(emptyList(), listOf(read.key), listOf(read), listOf(edited))
    assertEquals(listOf(read.key), change.disposed)
    assertEquals(listOf(edited), change.registered)
  }

  @Test
  fun `a point whose interface came under a new name is registered again, and so are the extensions of it`() {
    val renewed = mapOf("com.example.Greeter" to RenewedClass("com.example.Greeter\$\$v1", 7))
    val point =
      Contribution(
        ContributionKind.EXTENSION_POINT,
        """<extensionPoint name="greeter" interface="com.example.Greeter" dynamic="true"/>""",
        isStatic = false
      )
    val extension =
      Contribution(
        ContributionKind.EXTENSION,
        """<greeter implementation="com.example.Hello"/>""",
        isStatic = false,
        pointStamp = point.xml
      )

    val reshaped = point.renewedBy(renewed)

    assertTrue(reshaped.xml.contains("interface=\"com.example.Greeter\$\$v1\""))
    assertNotEquals(point.key, reshaped.key)
    assertNotEquals(extension.key, extension.renewedBy(renewed).key)
    assertEquals(extension.xml, extension.renewedBy(renewed).xml)
  }

  @Test
  fun `at start registers what the jar does not hold, and nothing of what it does`() {
    val change = planContributions(listOf(parser), emptyList(), emptyList(), listOf(toolWindow, parser, action))
    assertEquals(listOf(toolWindow, action), change.registered)
    assertEquals(emptyList<String>(), change.disposed + change.notes)
  }

  @Test
  fun `a changed element is disposed and registered again, a removed one only disposed, the rest left alone`() {
    val registered = listOf(toolWindow.key, action.key)
    val change = planContributions(emptyList(), registered, listOf(toolWindow, action), listOf(movedToolWindow))
    assertEquals(listOf(action.key, toolWindow.key), change.disposed)
    assertEquals(listOf(movedToolWindow), change.registered)
  }

  @Test
  fun `a static element that changes is registered by the host, with a note on both the new and the old one`() {
    val changed = parser.copy(xml = """<lang.parserDefinition language="Bar"/>""")
    val change = planContributions(listOf(parser), emptyList(), listOf(parser), listOf(changed))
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
    val change = planContributions(emptyList(), emptyList(), emptyList(), listOf(theme))
    assertEquals(listOf(theme), change.registered)
    assertEquals(emptyList<String>(), change.notes)
  }

  @Test
  fun `a theme the jar registers is withdrawn once removed or changed, and registered by the host when it returns`() {
    val removed = planContributions(listOf(theme), emptyList(), listOf(theme), emptyList())
    assertEquals(listOf(theme), removed.withdrawn)
    assertEquals(emptyList<String>(), removed.notes)
    val renamed = theme.copy(xml = """<themeProvider id="ember" path="/themes/dusk.theme.json"/>""")
    val changed = planContributions(listOf(theme), emptyList(), listOf(theme), listOf(renamed))
    assertEquals(listOf(theme), changed.withdrawn)
    assertEquals(listOf(renamed), changed.registered)
    val returned = planContributions(emptyList(), emptyList(), emptyList(), listOf(theme))
    assertEquals(listOf(theme), returned.registered)
  }

  @Test
  fun `what the jar holds of a point that is not dynamic stays, and is noted only as it is dropped`() {
    val dropped = planContributions(listOf(parser), emptyList(), listOf(parser), emptyList())
    assertEquals(emptyList<Contribution>(), dropped.withdrawn)
    assertEquals(1, dropped.notes.size)
    assertEquals(emptyList<String>(), planContributions(listOf(parser), emptyList(), emptyList(), emptyList()).notes)
  }
}
