package com.avi12.intellijsvelte.web.runtime

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.ide.SessionResources
import com.avi12.intellijsvelte.ide.blocking
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireInt
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.web.RuntimeMessage
import com.avi12.intellijsvelte.wire.web.runtime.RuntimeField
import com.intellij.openapi.application.EDT
import com.intellij.openapi.components.service
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** The messages of chrome.runtime, chrome.management, chrome.idle and chrome.proxy. */
internal fun IdeContext.runtimeHandlers(): Map<String, IdeHandler> {
  val sessionResources = project.service<SessionResources>()
  val idle = state.keep { IdleWatches(this).also { sessionResources.onEnd(it::stop) } }
  val plugins = state.keep { PluginWatch(this).also { sessionResources.onEnd(it::stop) } }
  val uninstallPage = state.keep { UninstallPage(this) }
  return mapOf(
    RuntimeMessage.OPEN_OPTIONS_PAGE to { withContext(Dispatchers.EDT) { openOptionsPage(project).toJson() } },
    RuntimeMessage.WATCH_IDLE to { data ->
      val watchId = data.requireInt(RuntimeField.WATCH_ID)
      val threshold = data.member(RuntimeField.THRESHOLD).intOrNull()
      threshold?.let { idle.watch(watchId, it) } ?: idle.end(watchId)
      JsonNull
    },
    RuntimeMessage.READ_PROXY to { blocking { readProxy() } },
    RuntimeMessage.SET_UNINSTALL_URL to { data ->
      uninstallPage.set(data.stringOrNull())
      JsonNull
    },
    RuntimeMessage.WATCH_PLUGINS to { data ->
      val isWatching = data.booleanOrNull() == true
      if (isWatching) {
        plugins.start()
      } else {
        plugins.stop()
      }
      JsonNull
    }
  )
}
