package com.avi12.intellijsvelte.ui.interaction

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.wire.Field
import com.intellij.openapi.Disposable
import com.intellij.openapi.util.Disposer
import javax.swing.JComponent
import javax.swing.JList
import javax.swing.JTable
import javax.swing.JTree
import javax.swing.TransferHandler

/** One component's context menu, drag source and drop target: set by attributes any tag has. */
internal class Interactions(
  private val widget: Widget,
  private val emit: (name: String, payload: JsonValue) -> Unit
) {
  private val control: JComponent
    get() = widget.control
  private var menu: ContextMenuPopup? = null
  private var dragData: Map<String, String> = emptyMap()
  private var formerHandler: TransferHandler? = null
  private var isDraggable = false
  private var dropParent: Disposable? = null

  init {
    DragGestures.install(control)
    MenuGestures.install(control)
  }

  fun setContextMenu(value: JsonValue) {
    val isRemoved = value == JsonNull
    if (isRemoved) {
      menu?.uninstall()
      menu = null
      return
    }
    val current = menu ?: ContextMenuPopup(widget, emit).also { it.install() }
    menu = current
    current.set(value)
  }

  fun setDragData(value: JsonValue) {
    val members = (value as? JsonObject)?.members.orEmpty()
    dragData = members.mapNotNull { (type, data) -> data.stringOrNull()?.let { type to it } }.toMap()
  }

  fun setDraggable(value: JsonValue) {
    val shouldDrag = value.booleanOrNull() ?: false
    val isUnchanged = shouldDrag == isDraggable
    if (isUnchanged) {
      return
    }
    isDraggable = shouldDrag
    if (shouldDrag) {
      formerHandler = control.transferHandler
      control.transferHandler =
        DragSource(::payload) { effect ->
          emit(EventName.DRAG_END, jsonObject(Field.DROP_EFFECT to effect.toJson()))
        }
    } else {
      control.transferHandler = formerHandler
    }
    // Lists, trees and tables start their own drags; anything else goes through DragGestures
    when (val target = control) {
      is JList<*> -> target.dragEnabled = shouldDrag
      is JTree -> target.dragEnabled = shouldDrag
      is JTable -> target.dragEnabled = shouldDrag
      else -> target.putClientProperty(DragGestures.KEY, shouldDrag)
    }
  }

  fun setDropAccept(value: JsonValue) {
    dropParent?.let(Disposer::dispose)
    dropParent = null
    val accepted = value.stringsOrEmpty().toSet()
    if (accepted.isEmpty()) {
      return
    }
    val parent = Disposer.newDisposable("intellij-svelte drop target")
    installDropTarget(widget, accepted, parent) { payload -> emit(EventName.DROP, payload) }
    dropParent = parent
  }

  private fun payload(): DragPayload = DragPayload(dragData, widget.items?.selectedItems() ?: ItemsSelected())

  fun dispose() {
    dropParent?.let(Disposer::dispose)
    dropParent = null
    menu?.uninstall()
  }
}
