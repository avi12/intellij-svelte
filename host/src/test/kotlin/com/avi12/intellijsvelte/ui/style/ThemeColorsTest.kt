package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.projects.projectNamed
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.Tag
import com.avi12.intellijsvelte.ui.nodes.NodeRegistry
import com.avi12.intellijsvelte.ui.ops.Op
import com.avi12.intellijsvelte.ui.ops.OpApplier
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.awt.Color
import javax.swing.SwingUtilities
import javax.swing.UIManager
import javax.swing.plaf.ColorUIResource

private val DARK = Color(0x2B2D30)
private val LIGHT = Color(0xF7F8FA)
private const val PANEL_BACKGROUND = "Panel.background"

/** A widget whose stylesheet color stops applying takes the current theme's, and follows the theme after. */
class ThemeColorsTest {
  private val before = UIManager.getColor(PANEL_BACKGROUND)

  @AfterEach
  fun restoreTheme() {
    UIManager.put(PANEL_BACKGROUND, before)
  }

  private fun theme(color: Color) {
    UIManager.put(PANEL_BACKGROUND, ColorUIResource(color))
  }

  private fun style(text: String) = Op.SetAttribute(1, Attribute.STYLE, JsonReader(text).readDocument())

  @Test
  fun `a panel's background follows the theme from dark to light to dark, styled and unstyled`() {
    theme(DARK)
    val nodes = NodeRegistry(projectNamed("web")) { _, _, _ -> }
    val applier = OpApplier(nodes) { error(it) }
    applier.apply(listOf(Op.Create(1, Tag.PANEL)))
    val panel = checkNotNull(nodes[1]).widget.control
    assertEquals(DARK, Color(panel.background.rgb))

    theme(LIGHT)
    SwingUtilities.updateComponentTreeUI(panel)
    applier.apply(listOf(style("""{"backgroundColor":"#ff0000"}"""), style("{}")))
    assertEquals(LIGHT, Color(panel.background.rgb))

    theme(DARK)
    SwingUtilities.updateComponentTreeUI(panel)
    assertEquals(DARK, Color(panel.background.rgb))
    applier.renewAll()
    assertEquals(DARK, Color(panel.background.rgb))
  }
}
