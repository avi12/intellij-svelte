package com.avi12.intellijsvelte.ui.ops

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.projects.projectNamed
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.Tag
import com.avi12.intellijsvelte.ui.nodes.NodeRegistry
import com.avi12.intellijsvelte.ui.paint.PaintedButtonUI
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import javax.swing.AbstractButton

class RenewAllTest {
  @Test
  fun `a swap that left a widget without its text gets it back from the node`() {
    val nodes = NodeRegistry(projectNamed("web")) { _, _, _ -> }
    val applier = OpApplier(nodes) { error(it) }
    applier.apply(listOf(Op.Create(1, Tag.BUTTON), Op.SetAttribute(1, Attribute.TEXT, "Save".toJson())))
    val button = nodes[1]?.component as AbstractButton
    // What a field a swap added, or a widget made again, starts with
    button.text = ""

    applier.renewAll()

    assertEquals("Save", button.text)
  }

  @Test
  fun `an unset attribute is not handed back`() {
    val nodes = NodeRegistry(projectNamed("web")) { _, _, _ -> }
    val applier = OpApplier(nodes) { error(it) }
    applier.apply(listOf(Op.Create(1, Tag.BUTTON), Op.SetAttribute(1, Attribute.TEXT, "Save".toJson())))
    applier.apply(listOf(Op.UnsetAttribute(1, Attribute.TEXT)))

    assertEquals(emptyMap<String, Any>(), nodes[1]?.attributes)
  }

  @Test
  fun `a styled button keeps its painted look and size after a theme change and after a swap's re-apply`() {
    val nodes = NodeRegistry(projectNamed("web")) { _, _, _ -> }
    val applier = OpApplier(nodes) { error(it) }
    val style =
      JsonReader(
        """{"paddingTop":4,"paddingRight":4,"paddingBottom":4,"paddingLeft":4,"borderRadius":4,"backgroundColor":"transparent"}"""
      ).readDocument()
    applier.apply(
      listOf(
        Op.Create(1, Tag.BUTTON),
        Op.SetAttribute(1, Attribute.TEXT, "x".toJson()),
        Op.SetAttribute(1, Attribute.STYLE, style)
      )
    )
    val button = nodes[1]?.component as AbstractButton
    val width = button.preferredSize.width
    assertEquals(PaintedButtonUI::class.java, button.ui.javaClass)

    button.updateUI()
    assertEquals(PaintedButtonUI::class.java, button.ui.javaClass)
    assertEquals(width, button.preferredSize.width)

    applier.renewAll()
    assertEquals(PaintedButtonUI::class.java, button.ui.javaClass)
    assertEquals(width, button.preferredSize.width)
  }
}
