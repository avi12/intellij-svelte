package com.avi12.intellijsvelte.ui.widgets.collection.tree

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.projects.projectNamed
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.OnUiThread
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.wire.Field
import com.intellij.ui.tree.ui.DefaultTreeUI
import com.intellij.ui.treeStructure.Tree
import com.intellij.util.ui.tree.TreeUtil
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import java.awt.Point
import java.awt.event.InputEvent
import java.awt.event.MouseAdapter
import java.awt.event.MouseEvent
import javax.swing.UIManager

private const val WIDTH = 600
private const val HEIGHT = 400
private const val CLICK_APART_MS = 10_000L
private const val GROUP = 0
private const val FIRST_LEAF = 1
private const val LAST_ROW = 2

@ExtendWith(OnUiThread::class)
class TreePressTest {
  private val activated = mutableListOf<String?>()
  private var clock = 0L

  private val widget = treeWidget()
  private val tree = widget.control as Tree

  init {
    val nodes =
      """[{"id":"group","label":"Group","isExpanded":true,"children":[{"id":"a","label":"A"},{"id":"b","label":"B"}]}]"""
    widget.setAttribute(Attribute.NODES, JsonReader(nodes).readDocument())
    widget.setAttribute(Attribute.IS_SINGLE_CLICK_ACTIVATED, true.toJson())
    tree.setSize(WIDTH, HEIGHT)
    tree.doLayout()
  }

  private fun treeWidget(): TreeWidget {
    // As the themes of the IDE do; the look and feel of a test has the JDK's tree
    UIManager.put("TreeUI", DefaultTreeUI::class.java.name)
    return TreeWidget(
      WidgetContext(
        project = projectNamed("tree"),
        emit = { name, payload ->
          val isActivation = name == EventName.ACTIVATE
          if (isActivation) {
            activated += payload.member(Field.ID).stringOrNull()
          }
        },
        notifyParent = {}
      )
    )
  }

  private fun click(
    x: Int,
    y: Int
  ) {
    clock += CLICK_APART_MS
    press(x, y, count = 1)
  }

  private fun doubleClick(
    x: Int,
    y: Int
  ) {
    click(x, y)
    press(x, y, count = 2)
  }

  private fun press(
    x: Int,
    y: Int,
    count: Int
  ) {
    val gesture =
      listOf(
        MouseEvent.MOUSE_PRESSED to InputEvent.BUTTON1_DOWN_MASK,
        MouseEvent.MOUSE_RELEASED to 0,
        MouseEvent.MOUSE_CLICKED to 0
      )
    gesture.forEach { (id, modifiers) ->
      tree.dispatchEvent(MouseEvent(tree, id, clock, modifiers, x, y, count, false, MouseEvent.BUTTON1))
    }
  }

  private fun clickRow(
    row: Int,
    x: Int
  ) = tree.getRowBounds(row).let { click(x, it.y + it.height / 2) }

  @Test
  fun `the right end of a leaf's row selects and activates it`() {
    assertTrue(tree.getRowBounds(FIRST_LEAF).run { x + width } < WIDTH - 1)

    clickRow(FIRST_LEAF, WIDTH - 1)

    assertEquals(listOf("a"), activated)
    assertEquals(listOf("a"), widget.items.selectedItems().ids)
  }

  @Test
  fun `the row that was clicked is activated, also when the app selected another meanwhile`() {
    tree.addMouseListener(
      object : MouseAdapter() {
        override fun mousePressed(event: MouseEvent) {
          widget.setAttribute(Attribute.SELECTED_ID, "a".toJson())
        }
      }
    )

    clickRow(LAST_ROW, WIDTH - 1)

    assertEquals(listOf("b"), activated)
  }

  @Test
  fun `the right end of a group's row opens and closes it`() {
    clickRow(GROUP, WIDTH - 1)
    assertTrue(tree.isCollapsed(GROUP))

    clickRow(GROUP, WIDTH - 1)
    assertTrue(tree.isExpanded(GROUP))
    assertEquals(emptyList<String>(), activated)
  }

  @Test
  fun `the arrow of a group toggles it once`() {
    val arrow = (0 until WIDTH).first { TreeUtil.isLocationInExpandControl(tree, it, tree.getRowBounds(GROUP).y + 5) }

    clickRow(GROUP, arrow)
    assertTrue(tree.isCollapsed(GROUP))
  }

  @Test
  fun `a leaf that begins at the column of the arrow is activated there too`() {
    widget.setAttribute(Attribute.IS_LEAF_UNINDENTED, true.toJson())
    tree.setSize(WIDTH, HEIGHT)

    clickRow(FIRST_LEAF, tree.getRowBounds(FIRST_LEAF).x + 1)
    clickRow(LAST_ROW, WIDTH - 1)

    assertEquals(listOf("a", "b"), activated)
  }

  @Test
  fun `a menu's row is the one at the pointer, whatever its text's width`() {
    val bounds = tree.getRowBounds(LAST_ROW)
    val atEnd = Point(WIDTH - 1, bounds.y)

    widget.items.selectForMenu(atEnd)
    widget.items.selectForMenu(Point(WIDTH - 1, bounds.y + bounds.height + 1))

    assertEquals("b", widget.items.itemAt(atEnd).id)
    assertEquals(listOf("b"), widget.items.selectedItems().ids)
  }

  @Test
  fun `a double click activates the row it is on, and nothing below the last one`() {
    widget.setAttribute(Attribute.IS_SINGLE_CLICK_ACTIVATED, false.toJson())
    val row = tree.getRowBounds(LAST_ROW)

    doubleClick(WIDTH - 1, row.y + 1)
    doubleClick(WIDTH - 1, row.y + row.height + 1)

    assertEquals(listOf("b"), activated)
  }

  @Test
  fun `below the last row nothing happens`() {
    tree.setSelectionRow(FIRST_LEAF)

    click(WIDTH / 2, tree.getRowBounds(LAST_ROW).run { y + height + 1 })

    assertEquals(emptyList<String>(), activated)
    assertTrue(tree.isExpanded(GROUP))
  }
}
