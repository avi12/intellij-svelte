package com.avi12.intellijsvelte.web.panels

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.ide.SessionResources
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.wire.web.PanelsMessage
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.service

/**
 * The messages of chrome.sidePanel and chrome.search. A tool window the app disabled is as it was once the app ends.
 */
internal fun IdeContext.panelsHandlers(): Map<String, IdeHandler> {
  val panels =
    state.keep {
      SidePanels(project).also { made ->
        project.service<SessionResources>().onEnd { ApplicationManager.getApplication().invokeLater(made::restore) }
      }
    }
  return mapOf(
    PanelsMessage.OPEN_SIDE_PANEL to { data ->
      panels.open(data)
      JsonNull
    },
    PanelsMessage.CLOSE_SIDE_PANEL to { data ->
      panels.close(data)
      JsonNull
    },
    PanelsMessage.SET_SIDE_PANEL_OPTIONS to { data ->
      panels.setOptions(data)
      JsonNull
    },
    PanelsMessage.READ_SIDE_PANEL_OPTIONS to { data -> panels.readOptions(data) },
    PanelsMessage.QUERY_SEARCH to { data ->
      querySearch(project, data)
      JsonNull
    }
  )
}
