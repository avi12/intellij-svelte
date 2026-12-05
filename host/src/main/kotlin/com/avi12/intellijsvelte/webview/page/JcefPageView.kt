package com.avi12.intellijsvelte.webview.page

import com.avi12.intellijsvelte.ide.appearance.ThemeWatcher
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.ui.style.cursor.Cursors
import com.avi12.intellijsvelte.webview.assets.AssetResourceHandler
import com.avi12.intellijsvelte.webview.assets.AssetServer
import com.avi12.intellijsvelte.webview.assets.WebViewSource
import com.avi12.intellijsvelte.webview.theme.IdeTheme
import com.intellij.openapi.util.Disposer
import com.intellij.ui.jcef.JBCefApp
import com.intellij.ui.jcef.JBCefBrowser
import com.intellij.ui.jcef.JBCefBrowserBase
import com.intellij.ui.jcef.JBCefJSQuery
import org.cef.browser.CefBrowser
import org.cef.browser.CefFrame
import org.cef.callback.CefMediaAccessCallback
import org.cef.handler.CefLoadHandlerAdapter
import org.cef.handler.CefPermissionHandler
import org.cef.handler.CefRequestHandlerAdapter
import org.cef.handler.CefResourceHandler
import org.cef.handler.CefResourceRequestHandler
import org.cef.handler.CefResourceRequestHandlerAdapter
import org.cef.misc.BoolRef
import org.cef.network.CefRequest
import java.net.URI
import javax.swing.JComponent

/**
 * A page in the IDE's own browser (JCEF). A local page lives at [ORIGIN], an address no server has: every request
 * to it is answered here by the page's [AssetServer]. What the page sends arrives on a browser thread and is
 * handed to [onSignal] there, already parsed.
 */
internal class JcefPageView private constructor(
  private val onSignal: (PageSignal) -> Unit,
  private val browser: JBCefBrowser,
  private val pageScript: String
) : PageView {
  private val query = JBCefJSQuery.create(browser as JBCefBrowserBase)
  private val waiting = ArrayList<JsonValue>()
  private var isLoaded = false

  @Volatile
  private var theme = IdeTheme.palette().toJson()

  @Volatile
  private var server: AssetServer? = null

  @Volatile
  private var isAutoHeight = false

  @Volatile
  private var allowedMedia = 0

  override val component: JComponent
    get() = browser.component

  private val tooltips = PageTooltips(browser.component)

  init {
    Cursors.leaveTo(browser.component)
    Disposer.register(this, browser)
    Disposer.register(browser, query)
    query.addHandler { payload ->
      PageSignal.parse(payload)?.let(::receive)
      null
    }
    browser.jbCefClient.addRequestHandler(Requests(), browser.cefBrowser)
    browser.jbCefClient.addLoadHandler(Loads(), browser.cefBrowser)
    browser.jbCefClient.addDisplayHandler(tooltips, browser.cefBrowser)
    browser.jbCefClient.addDisplayHandler(PageCursor(browser.component), browser.cefBrowser)
    // Each view has a client of its own, so the one permission handler a client takes is this view's.
    browser.jbCefClient.cefClient.addPermissionHandler(Permissions())
    ThemeWatcher(this, ::pushTheme)
  }

  private fun receive(signal: PageSignal) {
    if (signal is PageSignal.Titled) {
      tooltips.anchor = signal.bounds
    } else {
      onSignal(signal)
    }
  }

  override fun load(
    source: WebViewSource,
    isAutoHeight: Boolean,
    allowedMedia: Int
  ) {
    this.allowedMedia = allowedMedia
    synchronized(waiting) { isLoaded = false }
    this.isAutoHeight = isAutoHeight
    when (source) {
      is WebViewSource.Remote -> {
        server = null
        browser.loadURL(source.url)
      }

      is WebViewSource.Local -> {
        server = AssetServer(source, ::shim)
        browser.loadURL(ORIGIN + source.entry)
      }

      WebViewSource.Empty, is WebViewSource.Invalid -> {
        // Nothing to load: the view keeps the page it shows, and the server that page reads from
      }
    }
  }

  override fun post(message: JsonValue) {
    val isReady =
      synchronized(waiting) {
        if (!isLoaded) {
          waiting += message
        }
        isLoaded
      }
    if (isReady) {
      run(PageShim.receiveCall(message))
    }
  }

  override fun dispose() = Unit

  private fun shim(): String = PageShim.script(query.inject(PAYLOAD), theme, isAutoHeight) + "\n" + pageScript

  private fun pushTheme() {
    theme = IdeTheme.palette().toJson()
    run(PageShim.themeCall(theme))
  }

  private fun run(script: String) = browser.cefBrowser.executeJavaScript(script, browser.cefBrowser.url, 0)

  private fun loaded() {
    val messages =
      synchronized(waiting) {
        isLoaded = true
        waiting.toList().also { waiting.clear() }
      }
    messages.forEach { run(PageShim.receiveCall(it)) }
  }

  /** The path of a request to [ORIGIN], without its query; null for a request to anywhere else. */
  private fun localPath(url: String?): String? =
    url?.takeIf { it.startsWith("$ORIGIN/") }?.let { runCatching { URI(it).rawPath }.getOrNull() }

  private inner class Requests : CefRequestHandlerAdapter() {
    override fun getResourceRequestHandler(
      browser: CefBrowser?,
      frame: CefFrame?,
      request: CefRequest?,
      isNavigation: Boolean,
      isDownload: Boolean,
      requestInitiator: String?,
      disableDefaultHandling: BoolRef?
    ): CefResourceRequestHandler? {
      val assets = server ?: return null
      val path = localPath(request?.url) ?: return null
      return object : CefResourceRequestHandlerAdapter() {
        override fun getResourceHandler(
          browser: CefBrowser?,
          frame: CefFrame?,
          request: CefRequest?
        ): CefResourceHandler = AssetResourceHandler(assets.respond(path))
      }
    }
  }

  private inner class Permissions : CefPermissionHandler {
    override fun onRequestMediaAccessPermission(
      browser: CefBrowser?,
      frame: CefFrame?,
      requestingUrl: String?,
      requestedPermissions: Int,
      callback: CefMediaAccessCallback?
    ): Boolean {
      val granted =
        grantedMedia(
          requested = requestedPermissions,
          allowed = allowedMedia,
          requestingUrl = requestingUrl,
          localOrigin = ORIGIN
        )
      val isRefused = granted == 0
      if (isRefused) {
        callback?.Cancel()
      } else {
        callback?.Continue(granted)
      }
      return true
    }
  }

  private inner class Loads : CefLoadHandlerAdapter() {
    override fun onLoadStart(
      browser: CefBrowser?,
      frame: CefFrame?,
      transitionType: CefRequest.TransitionType?
    ) {
      // A local page gets the script inside its HTML; a remote one cannot, so it gets it as soon as it starts.
      val isRemotePage = frame?.isMain == true && server == null
      if (isRemotePage) {
        run(shim())
      }
    }

    override fun onLoadEnd(
      browser: CefBrowser?,
      frame: CefFrame?,
      httpStatusCode: Int
    ) {
      // A browser made without a window first shows a blank page, which hears nothing
      val isMainFrame = frame?.isMain == true && frame.url != BLANK
      if (isMainFrame) {
        loaded()
      }
    }
  }

  companion object {
    private const val ORIGIN = "https://intellij-svelte.localhost"
    private const val PAYLOAD = "payload"
    private const val BLANK = "about:blank"
    private const val HIDDEN_WIDTH = 1280
    private const val HIDDEN_HEIGHT = 720
    private const val UNSUPPORTED = "This IDE runs without its browser (JCEF), so web views cannot be shown here"

    /**
     * A new browser. Throws a [LinkageError] in a plugin that does not depend on `com.intellij.modules.jcef`, and
     * an [IllegalStateException] in an IDE that runs without its browser.
     */
    fun open(
      onSignal: (PageSignal) -> Unit,
      pageScript: String = ""
    ): PageView {
      check(JBCefApp.isSupported()) { UNSUPPORTED }
      return JcefPageView(onSignal, JBCefBrowser(), pageScript)
    }

    /** As [open], for a page nobody sees: it draws off screen and starts without being added to a window. */
    fun openHidden(
      onSignal: (PageSignal) -> Unit,
      pageScript: String
    ): PageView {
      check(JBCefApp.isSupported()) { UNSUPPORTED }
      val browser = JBCefBrowser.createBuilder().setOffScreenRendering(true).build()
      browser.component.setSize(HIDDEN_WIDTH, HIDDEN_HEIGHT)
      val view = JcefPageView(onSignal, browser, pageScript)
      browser.cefBrowser.createImmediately()
      return view
    }
  }
}
