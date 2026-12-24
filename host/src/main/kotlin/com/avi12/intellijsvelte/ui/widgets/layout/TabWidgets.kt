package com.avi12.intellijsvelte.ui.widgets.layout

import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.interaction.pointer.PointedTabbedPane
import com.avi12.intellijsvelte.ui.ops.ChildEdit
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.cursor.CursorKind
import com.avi12.intellijsvelte.ui.widgets.WidgetIcon
import com.avi12.intellijsvelte.ui.widgets.input.SelectionReporter
import com.avi12.intellijsvelte.ui.widgets.input.selectedIndexPayload
import java.awt.Color

/** A panel whose `title` its `tabs` parent shows on the tab strip. */
internal class TabWidget(
  context: WidgetContext
) : PanelWidget() {
  var title = ""
    private set

  private val icon = WidgetIcon { context.notifyParent() }
  val tabIcon get() = icon.current

  override val attributes: Map<String, AttributeSetter> =
    super.attributes + icon.attributes +
      (
        Attribute.TITLE to {
          title = it.stringOrNull().orEmpty()
          context.notifyParent()
        }
      )
}

internal class TabsWidget(
  context: WidgetContext
) : Widget() {
  override val component = PointedTabbedPane()
  private val selection = SelectionReporter(context, EventName.CHANGE)
  private var wantedIndex: Int? = null
  private val titles = TabTitles(component) { context.emit(EventName.CLICK, selectedIndexPayload(it)) }

  override val attributes: Map<String, AttributeSetter>
    get() =
      mapOf(
        Attribute.IS_UNDERLINED to {
          val isWanted = it.booleanOrNull() == true
          if (isWanted) {
            underlineTabs(component)
          }
        },
        Attribute.SELECTED_INDEX to {
          wantedIndex = it.intOrNull()
          select()
        }
      )

  init {
    component.addChangeListener { selection.report(component.selectedIndex) }
  }

  override fun styleChanged(style: Style) {
    titles.cursor = style.cursor ?: CursorKind.DEFAULT
  }

  override fun childrenChanged(
    edits: List<ChildEdit<UiNode>>,
    children: List<UiNode>
  ) {
    for (edit in edits) {
      when (edit) {
        is ChildEdit.Remove -> {
          component.removeTabAt(edit.index)
        }

        is ChildEdit.Insert -> {
          val tab = edit.item
          component.insertTab(titleOf(tab), iconOf(tab), tab.component, null, edit.index)
        }
      }
    }
    select()
  }

  override fun childHintsChanged(children: List<UiNode>) {
    children.forEachIndexed { index, child ->
      component.setTitleAt(index, titleOf(child))
      component.setIconAt(index, iconOf(child))
      component.setForegroundAt(index, child.style.color?.let { Color(it, true) })
      component.setBackgroundAt(index, child.style.backgroundColor?.let { Color(it, true) })
    }
  }

  private fun iconOf(child: UiNode) = (child.widget as? TabWidget)?.tabIcon

  private fun titleOf(child: UiNode): String = (child.widget as? TabWidget)?.title.orEmpty()

  private fun select() {
    val wanted = wantedIndex
    val hasTabs = component.tabCount > 0
    val isSelectable = wanted != null && hasTabs
    if (isSelectable) {
      component.selectedIndex = wanted.coerceIn(0, component.tabCount - 1)
    }
    selection.report(component.selectedIndex)
  }
}
