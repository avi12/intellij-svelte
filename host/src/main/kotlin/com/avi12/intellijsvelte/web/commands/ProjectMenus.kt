package com.avi12.intellijsvelte.web.commands

import com.avi12.intellijsvelte.ide.IdeContext
import com.intellij.openapi.Disposable
import com.intellij.openapi.actionSystem.ActionManager
import com.intellij.openapi.actionSystem.Constraints
import com.intellij.openapi.actionSystem.DefaultActionGroup
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.ModalityState
import com.intellij.openapi.util.Disposer

/**
 * One project's context menu items. A group per menu of the IDE is added when the first item arrives and taken out
 * with the host; its items are read from [model] each time a menu opens, so a change needs nothing registered.
 */
internal class ProjectMenus(
  val context: IdeContext
) : Disposable {
  @Volatile var model: MenuModel = MenuModel.EMPTY
    private set

  // Read and written on the UI thread only
  private val added = mutableListOf<Pair<DefaultActionGroup, MenuRootGroup>>()
  private var isDisposed = false

  init {
    Disposer.register(context.parent, this)
  }

  fun show(next: MenuModel) {
    model = next
    onUiThread { install() }
  }

  private fun install() {
    val isInstalled = isDisposed || added.isNotEmpty()
    if (isInstalled) {
      return
    }
    val manager = ActionManager.getInstance()
    for (place in MenuPlace.entries) {
      val target = manager.getAction(place.groupId) as? DefaultActionGroup ?: continue
      val group = MenuRootGroup(this, place)
      target.add(group, Constraints.LAST, manager)
      added.add(target to group)
    }
  }

  override fun dispose() {
    model = MenuModel.EMPTY
    onUiThread {
      isDisposed = true
      val manager = ActionManager.getInstance()
      added.forEach { (target, group) -> target.remove(group, manager) }
      added.clear()
    }
  }

  private fun onUiThread(task: () -> Unit) {
    ApplicationManager.getApplication().invokeLater(task, ModalityState.any())
  }
}
