package com.avi12.intellijsvelte.ui.ops

import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.Tag
import com.avi12.intellijsvelte.ui.nodes.NodeRegistry
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import javax.swing.AbstractButton

class RenewAllTest {
  @Test
  fun `a swap that left a widget without its text gets it back from the node`() {
    val nodes = NodeRegistry { _, _, _ -> }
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
    val nodes = NodeRegistry { _, _, _ -> }
    val applier = OpApplier(nodes) { error(it) }
    applier.apply(listOf(Op.Create(1, Tag.BUTTON), Op.SetAttribute(1, Attribute.TEXT, "Save".toJson())))
    applier.apply(listOf(Op.UnsetAttribute(1, Attribute.TEXT)))

    assertEquals(emptyMap<String, Any>(), nodes[1]?.attributes)
  }
}
