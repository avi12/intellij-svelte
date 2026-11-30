package com.avi12.intellijsvelte.webview

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireInt
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.application.EDT
import com.intellij.openapi.components.service
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** What the app addresses to one element by its id: data for a web view's page, and the keyboard focus. */
internal fun webViewHandlers(context: IdeContext): Map<String, IdeHandler> =
  mapOf(
    MessageType.POST_WEB_VIEW_MESSAGE to { data ->
      val id = data.requireInt(Field.ID)
      val message = data.member(Field.MESSAGE)
      val host = context.project.service<HostService>()
      withContext(Dispatchers.EDT) { host.ui.deliver(id, message) }
      JsonNull
    },
    MessageType.FOCUS_ELEMENT to { data ->
      val id = data.requireInt(Field.ID)
      val host = context.project.service<HostService>()
      withContext(Dispatchers.EDT) { host.ui.focus(id) }
      JsonNull
    }
  )
