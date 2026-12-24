package com.avi12.intellijsvelte.ui.widgets.button

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.interaction.pointer.PointedPanel
import com.avi12.intellijsvelte.ui.menu.MenuDrawing
import com.avi12.intellijsvelte.web.commands.MenuModel
import com.avi12.intellijsvelte.wire.Field
import com.intellij.openapi.actionSystem.ActionGroup
import com.intellij.openapi.actionSystem.ActionManager
import com.intellij.openapi.actionSystem.ActionToolbar
import com.intellij.openapi.actionSystem.ActionUpdateThread
import com.intellij.openapi.actionSystem.AnAction
import com.intellij.openapi.actionSystem.AnActionEvent
import java.awt.BorderLayout

private const val TOOLBAR_PLACE = "intellij-svelte.Toolbar"

/** The IDE's toolbar, whose buttons are the `actions` the app lists. */
internal class ToolbarWidget(
  context: WidgetContext
) : Widget() {
  @Volatile private var model = MenuModel.EMPTY
  private val drawing =
    MenuDrawing(
      childrenOf = { parentId, _ -> model.childrenOf(parentId) },
      hasChildren = { model.hasChildren(it) },
      choose = { _, id -> context.emit(EventName.MENU_CLICK, jsonObject(Field.ID to id.toJson())) }
    )
  private var toolbar: ActionToolbar? = null

  override val component = PointedPanel(BorderLayout())

  override val attributes: Map<String, AttributeSetter>
    get() =
      mapOf(
        Attribute.ACTIONS to {
          model = MenuModel.parse(it)
          toolbar?.updateActionsAsync() ?: build(isHorizontal = true)
        },
        Attribute.IS_VERTICAL to { build(isHorizontal = it.booleanOrNull() != true) }
      )

  private fun build(isHorizontal: Boolean) {
    val group = ToolbarGroup(drawing)
    val built = ActionManager.getInstance().createActionToolbar(TOOLBAR_PLACE, group, isHorizontal)
    built.targetComponent = component
    toolbar = built
    component.removeAll()
    component.add(built.component, BorderLayout.CENTER)
    component.revalidate()
    component.repaint()
  }
}

private class ToolbarGroup(
  private val drawing: MenuDrawing
) : ActionGroup(),
  HostExtension {
  override fun getActionUpdateThread(): ActionUpdateThread = ActionUpdateThread.BGT

  override fun getChildren(event: AnActionEvent?): Array<AnAction> = drawing.actions(null, event)
}
