package com.avi12.intellijsvelte.web.offscreen

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.ide.SessionResources
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.webview.page.PageSignal
import com.avi12.intellijsvelte.webview.page.PageView
import com.avi12.intellijsvelte.webview.page.PageViewRequest
import com.avi12.intellijsvelte.webview.page.RuntimeShim
import com.avi12.intellijsvelte.webview.page.openPageView
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.OffscreenMessage
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.EDT
import com.intellij.openapi.application.ModalityState
import com.intellij.openapi.components.service
import com.intellij.openapi.util.Disposer
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** The one hidden document of an app; used on the UI thread only. */
private class OffscreenDocument(
  private val context: IdeContext
) {
  private var view: PageView? = null

  /** Loads the page, into the document that is open when there is one; a page that cannot be shown leaves none open. */
  fun open(data: JsonValue) {
    val page = PageRequest.of(data)
    val request = PageViewRequest(::signalled, RuntimeShim.SCRIPT, true)
    runCatching {
      page.loadInto(view ?: adopt(openPageView(context.project, request)))
    }.onFailure { close() }.getOrThrow()
  }

  fun post(message: JsonValue) {
    view?.post(message)
  }

  fun close() {
    view?.let(Disposer::dispose)
    view = null
  }

  private fun adopt(opened: PageView): PageView {
    Disposer.register(context.parent, opened)
    view = opened
    return opened
  }

  private fun signalled(signal: PageSignal) {
    if (signal is PageSignal.Message) {
      context.send(OffscreenMessage.OFFSCREEN_MESSAGE, jsonObject(Field.MESSAGE to signal.data))
    }
  }
}

/** The messages of chrome.offscreen. */
internal fun IdeContext.offscreenHandlers(): Map<String, IdeHandler> {
  val document =
    state.keep {
      OffscreenDocument(this).also { made ->
        project.service<SessionResources>().onEnd {
          ApplicationManager.getApplication().invokeLater(made::close, ModalityState.any())
        }
      }
    }
  return mapOf(
    OffscreenMessage.OPEN_OFFSCREEN_DOCUMENT to { data ->
      withContext(Dispatchers.EDT) { document.open(data) }
      JsonNull
    },
    OffscreenMessage.CLOSE_OFFSCREEN_DOCUMENT to { _ ->
      withContext(Dispatchers.EDT) { document.close() }
      JsonNull
    },
    OffscreenMessage.POST_OFFSCREEN_MESSAGE to { data ->
      withContext(Dispatchers.EDT) { document.post(data.member(Field.MESSAGE)) }
      JsonNull
    }
  )
}
