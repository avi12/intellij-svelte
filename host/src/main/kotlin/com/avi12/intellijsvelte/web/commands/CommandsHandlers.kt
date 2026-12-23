package com.avi12.intellijsvelte.web.commands

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.CommandsMessage
import com.avi12.intellijsvelte.wire.web.windows.CommandsField
import com.intellij.openapi.actionSystem.ActionManager
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.keymap.KeymapUtil
import com.intellij.openapi.options.Configurable
import com.intellij.openapi.options.ShowSettingsUtil
import com.intellij.openapi.options.ex.ConfigurableWrapper
import com.intellij.openapi.project.Project
import java.util.function.Consumer
import java.util.function.Predicate

private const val KEYMAP_SETTINGS_ID = "preferences.keymap"

private fun describeCommands(data: JsonValue): JsonValue {
  val manager = ActionManager.getInstance()
  val found =
    data.member(CommandsField.IDS).stringsOrEmpty().mapNotNull { id ->
      val action = manager.getAction(id) ?: return@mapNotNull null
      val text = action.templatePresentation.text.orEmpty()
      jsonObject(
        Field.ID to id.toJson(),
        Field.DESCRIPTION to text.toJson(),
        CommandsField.SHORTCUT to KeymapUtil.getFirstKeyboardShortcutText(action).toJson()
      )
    }
  return JsonArray(found)
}

// The dialog is modal: opened later, so the app has its answer at once
private fun openKeymap(project: Project): JsonValue {
  val isKeymap =
    Predicate<Configurable> { configurable ->
      (configurable as? ConfigurableWrapper)?.id == KEYMAP_SETTINGS_ID
    }
  ApplicationManager.getApplication().invokeLater {
    ShowSettingsUtil.getInstance().showSettingsDialog(project, isKeymap, Consumer<Configurable> {})
  }
  return JsonNull
}

/** The messages of chrome.commands, chrome.contextMenus and chrome.action. */
internal fun IdeContext.commandsHandlers(): Map<String, IdeHandler> {
  val menus = state.keep { ProjectMenus(this) }
  return mapOf(
    CommandsMessage.GET_COMMANDS to { data -> describeCommands(data) },
    CommandsMessage.OPEN_SHORTCUT_SETTINGS to { _ -> openKeymap(project) },
    CommandsMessage.SET_CONTEXT_MENUS to { data ->
      menus.show(data)
      JsonNull
    }
  )
}
