package com.avi12.intellijsvelte.webview.page

import com.intellij.ui.jcef.JBCefApp
import com.intellij.ui.jcef.JBCefBrowser

private const val HIDDEN_WIDTH = 1280
private const val HIDDEN_HEIGHT = 720

/**
 * The host built against an IDE that has a browser (JCEF); `src/nojcef` holds the other build's. Throws a
 * [LinkageError] where the plugin runs in an IDE without one: ask through [requestPageView], which words it.
 */
internal fun openPageView(request: PageViewRequest): PageViewOpening {
  val isEnabled = JBCefApp.isSupported()
  if (!isEnabled) {
    return PageViewOpening.Unavailable(UnavailableReason.BROWSER_DISABLED)
  }
  if (request.isHidden) {
    return PageViewOpening.Opened(hidden(request))
  }
  return PageViewOpening.Opened(pageOn(JBCefBrowser(), request))
}

private fun pageOn(
  browser: JBCefBrowser,
  request: PageViewRequest
) = JcefPageView(request.onSignal, browser, request.pageScript)

/** A page nobody sees: it draws off screen and starts without being added to a window. */
private fun hidden(request: PageViewRequest): PageView {
  val browser = JBCefBrowser.createBuilder().setOffScreenRendering(true).build()
  browser.component.setSize(HIDDEN_WIDTH, HIDDEN_HEIGHT)
  val view = pageOn(browser, request)
  browser.cefBrowser.createImmediately()
  return view
}
