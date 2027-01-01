package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.ui.style.Style
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.awt.Dimension
import java.awt.Rectangle
import javax.swing.JLabel
import javax.swing.JPanel
import javax.swing.JTextArea

class PanelLayoutTest {
  private fun style(json: String) = Style.parse(JsonReader(json).readDocument())

  private fun content(
    width: Int,
    height: Int
  ) = JPanel().apply {
    preferredSize = Dimension(width, height)
    minimumSize = Dimension(width / 2, height / 2)
  }

  private fun panelOf(
    panel: String,
    vararg children: Pair<java.awt.Component, String>
  ): JPanel {
    val layout = FlexLayout()
    val container = JPanel(layout)
    val styles = children.map { style(it.second) }
    layout.panel = style(panel)
    styles.forEachIndexed { index, own ->
      container.add(children[index].first)
      layout.setStyle(children[index].first, own)
    }
    return container
  }

  private fun JPanel.laidOut(
    width: Int,
    height: Int
  ): List<Rectangle> {
    setSize(width, height)
    doLayout()
    return components.map { it.bounds }
  }

  @Test
  fun `a block panel stacks its children across its width`() {
    val panel = panelOf("""{"rowGap":4}""", content(40, 10) to "{}", content(20, 10) to """{"flexGrow":1}""")
    assertEquals(listOf(Rectangle(0, 0, 100, 10), Rectangle(0, 14, 100, 86)), panel.laidOut(100, 100))
    assertEquals(Dimension(40, 24), panel.preferredSize)
    assertEquals(Dimension(20, 14), panel.minimumSize)
  }

  @Test
  fun `a width of its own is kept in a column, and centred by automatic margins`() {
    val panel =
      panelOf(
        "{}",
        content(10, 10) to """{"width":40}""",
        content(10, 10) to """{"width":40,"marginLeft":"auto","marginRight":"auto"}""",
        content(10, 10) to """{"width":"calc(50% + -10px)"}""",
        content(200, 10) to """{"maxWidth":30}"""
      )
    val bounds = panel.laidOut(100, 100)
    assertEquals(listOf(0 to 40, 30 to 40, 0 to 40, 0 to 30), bounds.map { it.x to it.width })
  }

  @Test
  fun `sizes from the content read what it asks for and the least it takes`() {
    val asked =
      listOf(
        "max-content",
        "min-content",
        "fit-content",
        "stretch",
        "fit-content(40%)",
        "calc-size(max-content, calc(50% + 5px))"
      )
    val panel = panelOf("{}", *asked.map { content(60, 5) to """{"width":"$it"}""" }.toTypedArray())
    assertEquals(listOf(60, 30, 50, 50, 30, 35), panel.laidOut(50, 100).map { it.width })
  }

  @Test
  fun `a flex row takes every basis`() {
    fun widths(vararg styles: String) =
      panelOf(
        """{"display":"flex"}""",
        *styles.map { content(20, 5) to it }.toTypedArray()
      ).laidOut(100, 20).map { it.width }
    assertEquals(
      listOf(50, 50),
      widths("""{"flexGrow":1,"flexBasis":"0%"}""", """{"flexGrow":1,"flexBasis":"0%","width":60}""")
    )
    assertEquals(listOf(30, 25), widths("""{"flexBasis":30}""", """{"flexBasis":"25%"}"""))
    assertEquals(listOf(20, 60), widths("""{"flexBasis":"content","width":60}""", """{"width":60}"""))
  }

  @Test
  fun `a child that fills a column is as tall as its content while the column's height is open`() {
    val filling = content(10, 30) to """{"flexGrow":1,"flexShrink":1,"flexBasis":"0%","minHeight":0}"""
    val column = panelOf("""{"display":"flex","flexDirection":"column"}""", content(10, 10) to "{}", filling)
    assertEquals(40, column.preferredSize.height)
    assertEquals(listOf(10, 30), column.laidOut(100, 40).map { it.height })
    assertEquals(listOf(10, 90), column.laidOut(100, 100).map { it.height })
    val fixed = content(10, 30) to """{"flexGrow":1,"flexBasis":0,"minHeight":0}"""
    assertEquals(0, panelOf("""{"display":"flex","flexDirection":"column"}""", fixed).preferredSize.height)
  }

  @Test
  fun `a height in percent reads a panel whose height is its own`() {
    val row = panelOf("""{"display":"flex"}""", content(10, 10) to """{"height":"50%"}""", content(10, 10) to "{}")
    assertEquals(listOf(40, 80), row.laidOut(100, 80).map { it.height })
    assertEquals(10, row.preferredSize.height)
  }

  @Test
  fun `a share of a height is the content's in a panel that is only as tall as its content`() {
    val inner = panelOf("{}", content(10, 10) to """{"height":"50%"}""")
    val outer = panelOf("{}", inner to "{}")
    outer.laidOut(100, 80)
    inner.doLayout()
    assertEquals(10, inner.getComponent(0).height)
  }

  @Test
  fun `margins and gaps in percent are shares of the width`() {
    val panel =
      panelOf(
        """{"display":"flex","columnGap":"10%"}""",
        content(10, 10) to """{"marginTop":"5%"}""",
        content(10, 10) to "{}"
      )
    val bounds = panel.laidOut(200, 50)
    assertEquals(listOf(Rectangle(0, 10, 10, 40), Rectangle(30, 0, 10, 50)), bounds)
  }

  @Test
  fun `a ratio gives the side the style leaves out`() {
    val panel =
      panelOf(
        "{}",
        content(10, 10) to """{"aspectRatio":2}""",
        content(10, 10) to """{"width":"50%","aspectRatio":4}"""
      )
    assertEquals(listOf(100 to 50, 50 to 13), panel.laidOut(100, 200).map { it.width to it.height })
    assertEquals(20, panelOf("{}", content(10, 20) to """{"aspectRatio":100}""").laidOut(100, 200).first().height)
  }

  @Test
  fun `a panel in a panel wraps at the width it gets`() {
    val inner =
      panelOf(
        """{"display":"flex","flexWrap":"wrap"}""",
        *Array(3) {
          content(40, 10) to
            """{"flexShrink":0}"""
        }
      )
    val outer = panelOf("{}", inner to "{}", content(10, 10) to "{}")
    assertEquals(listOf(Rectangle(0, 0, 90, 20), Rectangle(0, 20, 90, 10)), outer.laidOut(90, 100))
    assertEquals(120, outer.apply { setSize(0, 0) }.preferredSize.width)
  }

  @Test
  fun `wrapping text is as tall as its width makes it, in one pass`() {
    val area =
      JTextArea("word ".repeat(40)).apply {
        lineWrap = true
        wrapStyleWord = true
      }
    val panel = panelOf("{}", area to "{}")
    val wide = panel.laidOut(600, 1000).first().height
    val narrow = panel.laidOut(150, 1000).first().height
    assertEquals(true, narrow > wide * 2, "$wide then $narrow")
  }

  @Test
  fun `inline children stand on lines, between the blocks around them`() {
    val inline = """{"display":"inline-block"}"""
    val panel =
      panelOf(
        "{}",
        content(10, 10) to "{}",
        content(40, 10) to inline,
        content(40, 20) to inline,
        content(40, 10) to inline
      )
    val bounds = panel.laidOut(100, 100)
    assertEquals(
      listOf(Rectangle(0, 0, 100, 10), Rectangle(0, 20, 40, 10), Rectangle(40, 10, 40, 20), Rectangle(0, 30, 40, 10)),
      bounds
    )
  }

  @Test
  fun `text of two sizes is lined up by its baseline`() {
    val small = JLabel("a")
    val large = JLabel("a").apply { font = font.deriveFont(40f) }
    val panel = panelOf("""{"display":"flex","alignItems":"baseline"}""", small to "{}", large to "{}")
    val bounds = panel.laidOut(200, 100)
    val lines =
      listOf(small, large).mapIndexed { index, label ->
        bounds[index].y +
          label.getBaseline(label.width, label.height)
      }
    assertEquals(lines[0], lines[1])
    assertEquals(0, bounds[1].y)
  }

  @Test
  fun `content-box adds the padding to the width`() {
    val child = content(10, 10).apply { border = javax.swing.border.EmptyBorder(3, 4, 3, 4) }
    val panel = panelOf("{}", child to """{"width":40,"height":20,"boxSizing":"content-box"}""")
    assertEquals(Dimension(48, 26), panel.laidOut(100, 100).first().size)
  }
}
