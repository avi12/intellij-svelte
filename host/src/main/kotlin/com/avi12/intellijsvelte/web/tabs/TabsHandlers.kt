package com.avi12.intellijsvelte.web.tabs

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.ide.SessionResources
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireInt
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.TabsMessage
import com.avi12.intellijsvelte.wire.web.windows.TabsField
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.EDT
import com.intellij.openapi.components.service
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * The messages of chrome.tabs and chrome.windows. A change made here is reported like one the user made, also a pin,
 * which the IDE tells no listener about. The reports end with the app.
 */
internal fun IdeContext.tabsHandlers(): Map<String, IdeHandler> {
  val watcher =
    state.keep {
      BrowserWatcher(this).also { made ->
        project.service<SessionResources>().onEnd { ApplicationManager.getApplication().invokeLater(made::stop) }
      }
    }

  fun changing(handle: IdeHandler): IdeHandler = { data -> handle(data).also { watcher.changed() } }
  return mapOf(
    TabsMessage.READ_TABS to { withContext(Dispatchers.EDT) { browserSnapshot(project) } },
    TabsMessage.WATCH_TABS to { data ->
      withContext(Dispatchers.EDT) { watcher.watch(data.member(Field.IS_WATCHING).booleanOrNull() == true) }
      JsonNull
    },
    TabsMessage.OPEN_TAB to changing { data -> openTab(project, data) },
    TabsMessage.UPDATE_TAB to
      changing { data ->
        updateTab(data.requireInt(TabsField.TAB_ID), data)
        JsonNull
      },
    TabsMessage.CLOSE_TABS to
      changing { data ->
        closeTabs(data.member(TabsField.TAB_IDS).itemsOrEmpty().mapNotNull { it.intOrNull() })
        JsonNull
      },
    TabsMessage.RELOAD_TAB to { data ->
      reloadTab(data.requireInt(TabsField.TAB_ID))
      JsonNull
    },
    TabsMessage.OPEN_WINDOW to changing { data -> openWindow(data) },
    TabsMessage.UPDATE_WINDOW to
      changing { data ->
        updateWindow(data.requireInt(TabsField.WINDOW_ID), data)
        JsonNull
      },
    TabsMessage.CLOSE_WINDOW to { data ->
      closeWindow(data.requireInt(TabsField.WINDOW_ID))
      JsonNull
    }
  )
}
