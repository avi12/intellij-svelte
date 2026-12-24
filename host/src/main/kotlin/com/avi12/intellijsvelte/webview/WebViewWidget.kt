package com.avi12.intellijsvelte.webview

import com.avi12.intellijsvelte.capabilities.failureOf
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.style.FrameSide
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.webview.assets.WebViewSource
import com.avi12.intellijsvelte.webview.page.MediaDevice
import com.avi12.intellijsvelte.webview.page.PageFit
import com.avi12.intellijsvelte.webview.page.PageSignal
import com.avi12.intellijsvelte.webview.page.PageView
import com.avi12.intellijsvelte.webview.page.PageViewRequest
import com.avi12.intellijsvelte.webview.page.openPageView
import com.avi12.intellijsvelte.wire.Failure
import com.avi12.intellijsvelte.wire.Field
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.ModalityState
import com.intellij.openapi.components.service
import com.intellij.openapi.util.Disposer
import com.intellij.openapi.util.text.StringUtil
import javax.swing.JComponent
import javax.swing.SwingUtilities

/**
 * A web page among the native components. The browser is made when the first page is shown, never before, and a
 * view that cannot have one says why instead. Attributes arrive one by one, so the page is loaded once after them.
 */
internal class WebViewWidget(
  private val context: WidgetContext
) : Widget() {
  private val panel = WebViewPanel()
  private var sourceAddress: String? = null
  private var html: String? = null
  private var assetsRoot: String? = null
  private var isAutoHeight = false
  private var frameSide: FrameSide? = null
  private var allowedMedia = 0
  private var view: PageView? = null
  private var isViewRefused = false
  private var isLoadQueued = false
  private var isDisposed = false

  override val component: JComponent
    get() = panel

  override val attributes: Map<String, AttributeSetter>
    get() =
      mapOf(
        Attribute.SRC to { reloadWith { sourceAddress = it.stringOrNull() } },
        Attribute.HTML to { reloadWith { html = it.stringOrNull() } },
        Attribute.ASSETS_ROOT to { reloadWith { assetsRoot = it.stringOrNull() } },
        Attribute.IS_AUTO_HEIGHT to { reloadWith { isAutoHeight = it.booleanOrNull() == true } },
        Attribute.ALLOW to { reloadWith { allowedMedia = MediaDevice.maskOf(it) } },
        Attribute.HEIGHT to { resize { contentHeight = it.intOrNull() } }
      )

  override fun styleChanged(style: Style) {
    val next = style.interaction.frameSide
    val isChanged = next != frameSide
    if (isChanged) {
      panel.contentWidth = null
      reloadWith { frameSide = next }
    }
  }

  override fun receive(message: JsonValue) {
    load()
    view?.post(message)
  }

  override fun dispose() {
    isDisposed = true
    view?.let(Disposer::dispose)
    view = null
  }

  private fun reloadWith(change: () -> Unit) {
    change()
    if (isLoadQueued) {
      return
    }
    isLoadQueued = true
    SwingUtilities.invokeLater(::load)
  }

  private fun load() {
    val isLoadUnwanted = !isLoadQueued || isDisposed
    if (isLoadUnwanted) {
      return
    }
    isLoadQueued = false
    when (val source = WebViewSource.resolve(sourceAddress, html, assetsRoot)) {
      is WebViewSource.Empty -> Unit
      is WebViewSource.Invalid -> panel.showNote(StringUtil.escapeXmlEntities(source.reason))
      else -> pageView()?.load(source, PageFit.of(frameSide, isAutoHeight), allowedMedia)
    }
  }

  private fun pageView(): PageView? {
    val isSettled = view != null || isViewRefused
    if (isSettled) {
      return view
    }
    // Called on a browser thread: the tree and the layout are the UI thread's
    val signalled = { signal: PageSignal ->
      ApplicationManager.getApplication().invokeLater({ handle(signal) }, ModalityState.any())
    }
    runCatching { openPageView(context.project, PageViewRequest(signalled)) }
      .fold(::adopt) { refuse(failureOf(it)) }
    return view
  }

  private fun refuse(failure: Failure) {
    isViewRefused = true
    panel.showNote(StringUtil.escapeXmlEntities(failure.reason))
    val payload = jsonObject(Field.MESSAGE to failure.reason.toJson(), Field.MISSING to failure.missing.toJson())
    context.emit(EventName.UNAVAILABLE, payload)
  }

  private fun adopt(opened: PageView) {
    view = opened
    panel.show(opened.component)
    // The browser must not outlive the project, even when the app never disposes this element.
    Disposer.register(context.project.service<HostService>(), opened)
  }

  private fun handle(signal: PageSignal) {
    if (isDisposed) {
      return
    }
    when (signal) {
      is PageSignal.Message -> context.emit(EventName.MESSAGE, jsonObject(PageSignal.DATA to signal.data))
      is PageSignal.Height -> resize { contentHeight = signal.pixels }
      is PageSignal.Width -> resize { contentWidth = signal.pixels }
      is PageSignal.Titled -> Unit
    }
  }

  private fun resize(change: WebViewPanel.() -> Unit) {
    panel.change()
    context.notifyParent()
  }
}
