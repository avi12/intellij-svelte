package com.avi12.intellijsvelte.ui.interaction

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.menu.MenuDrawing
import com.avi12.intellijsvelte.web.commands.MenuModel
import com.avi12.intellijsvelte.wire.Field
import com.intellij.openapi.actionSystem.ActionGroup
import com.intellij.openapi.actionSystem.ActionManager
import com.intellij.openapi.actionSystem.ActionPlaces
import com.intellij.openapi.actionSystem.ActionUpdateThread
import com.intellij.openapi.actionSystem.AnAction
import com.intellij.openapi.actionSystem.AnActionEvent
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.ModalityState
import java.awt.Point
import java.awt.event.ActionListener
import java.awt.event.InputEvent
import java.awt.event.KeyEvent
import javax.swing.JComponent
import javax.swing.KeyStroke

private val MENU_KEYS =
  listOf(
    KeyStroke.getKeyStroke(KeyEvent.VK_CONTEXT_MENU, 0),
    KeyStroke.getKeyStroke(KeyEvent.VK_F10, InputEvent.SHIFT_DOWN_MASK)
  )

private class MenuGroup(
  private val drawing: MenuDrawing
) : ActionGroup(),
  HostExtension {
  override fun getActionUpdateThread(): ActionUpdateThread = ActionUpdateThread.BGT

  override fun getChildren(event: AnActionEvent?): Array<AnAction> = drawing.actions(null, event)
}

/**
 * A component's context menu. A right click asks the app (`contextmenu`) for the items; the next `contextMenu`
 * attribute with a new `serial` carries them, and the menu opens where the click was.
 */
internal class ContextMenuPopup(
  private val widget: Widget,
  private val emit: (name: String, payload: JsonValue) -> Unit
) {
  private val control: JComponent
    get() = widget.control
  private var askedAt: Point? = null
  private var serial: Int? = null

  fun install() {
    control.putClientProperty(MenuGestures.KEY, this)
    val opener = ActionListener { ask(Point(0, control.visibleRect.y)) }
    MENU_KEYS.forEach { control.registerKeyboardAction(opener, it, JComponent.WHEN_FOCUSED) }
  }

  fun uninstall() {
    control.putClientProperty(MenuGestures.KEY, null)
    MENU_KEYS.forEach(control::unregisterKeyboardAction)
  }

  fun ask(point: Point) {
    val items = widget.items
    items?.selectForMenu(point)
    val hit = items?.itemAt(point) ?: ItemHit()
    val selected = items?.selectedItems() ?: ItemsSelected()
    askedAt = point
    emit(EventName.CONTEXT_MENU, JsonObject(targetMembers(point, hit) + selected.members()))
  }

  fun set(value: JsonValue) {
    val next = value.member(Field.SERIAL).intOrNull()
    val isNew = next != serial
    serial = next
    val point = askedAt?.takeIf { isNew } ?: return
    askedAt = null
    val model = MenuModel.parse(value.member(Field.ITEMS))
    val drawing =
      MenuDrawing(
        childrenOf = { parentId, _ -> model.childrenOf(parentId) },
        hasChildren = model::hasChildren,
        choose = { _, id -> emit(EventName.MENU_CLICK, jsonObject(Field.ID to id.toJson())) }
      )
    // The attribute arrives while the commit applies, which holds events back
    ApplicationManager.getApplication().invokeLater({ show(point, drawing) }, ModalityState.any())
  }

  private fun show(
    point: Point,
    drawing: MenuDrawing
  ) {
    val hasNothing = drawing.childrenOf(null, null).isEmpty()
    val isSkipped = hasNothing || !control.isShowing
    if (isSkipped) {
      return
    }
    val popup = ActionManager.getInstance().createActionPopupMenu(ActionPlaces.POPUP, MenuGroup(drawing))
    popup.setTargetComponent(control)
    popup.component.show(control, point.x, point.y)
  }
}
