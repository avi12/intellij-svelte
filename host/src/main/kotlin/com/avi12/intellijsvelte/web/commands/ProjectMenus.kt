package com.avi12.intellijsvelte.web.commands

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.CommandsMessage
import com.avi12.intellijsvelte.wire.web.windows.CommandsField
import com.intellij.openapi.Disposable
import com.intellij.openapi.actionSystem.ActionManager
import com.intellij.openapi.actionSystem.AnActionEvent
import com.intellij.openapi.actionSystem.Constraints
import com.intellij.openapi.actionSystem.DefaultActionGroup
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.ModalityState
import com.intellij.openapi.util.Disposer

/** How long a menu waits for the app to compute its items before it shows the ones it has. */
private const val COMPUTE_TIMEOUT_MS = 500L

/**
 * One project's context menu items. A group per action group that has an item is added as the items arrive and taken
 * out with the host; its items are read from [model] each time a menu opens, so a change needs nothing registered.
 */
internal class ProjectMenus(
  val context: IdeContext
) : Disposable {
  @Volatile var model: MenuModel = MenuModel.EMPTY
    private set

  @Volatile private var isComputedOnShow = false

  // Read and written on the UI thread only
  private val added = mutableMapOf<String, Pair<DefaultActionGroup, MenuRootGroup>>()
  private var isDisposed = false

  init {
    Disposer.register(context.parent, this)
  }

  fun show(data: JsonValue) {
    read(data)
    onUiThread { install() }
  }

  /** Asks the app for the items of the place a menu is opening at; never on the UI thread, which would wait. */
  fun computeFor(event: AnActionEvent) {
    val isSkipped = !isComputedOnShow || ApplicationManager.getApplication().isDispatchThread
    if (isSkipped) {
      return
    }
    val question = JsonObject(menuPlaceOf(event))
    val answer = NodeQuery.request(context.project, CommandsMessage.CONTEXT_MENU_SHOWN, question)
    NodeQuery.await(answer, COMPUTE_TIMEOUT_MS)?.let(::read)
  }

  fun reportClick(
    event: AnActionEvent,
    id: String
  ) {
    val click = JsonObject(menuPlaceOf(event) + (Field.ID to id.toJson()))
    context.send(CommandsMessage.CONTEXT_MENU_CLICKED, click)
  }

  private fun read(data: JsonValue) {
    model = MenuModel.parse(data.member(Field.ITEMS))
    isComputedOnShow = data.member(CommandsField.IS_COMPUTED_ON_SHOW).booleanOrNull() ?: false
  }

  private fun install() {
    if (isDisposed) {
      return
    }
    val manager = ActionManager.getInstance()
    for (groupId in model.groupIds - added.keys) {
      val target = manager.getAction(groupId) as? DefaultActionGroup ?: continue
      val group = MenuRootGroup(this, groupId)
      target.add(group, Constraints.LAST, manager)
      added[groupId] = target to group
    }
  }

  override fun dispose() {
    model = MenuModel.EMPTY
    isComputedOnShow = false
    onUiThread {
      isDisposed = true
      val manager = ActionManager.getInstance()
      added.values.forEach { (target, group) -> target.remove(group, manager) }
      added.clear()
    }
  }

  private fun onUiThread(task: () -> Unit) {
    ApplicationManager.getApplication().invokeLater(task, ModalityState.any())
  }
}
