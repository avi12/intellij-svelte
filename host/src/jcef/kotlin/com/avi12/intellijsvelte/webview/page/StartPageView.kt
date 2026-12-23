package com.avi12.intellijsvelte.webview.page

import com.intellij.ui.jcef.JBCefApp
import com.intellij.ui.jcef.JBCefBrowser

private const val HIDDEN_WIDTH = 1280
private const val HIDDEN_HEIGHT = 720

/**
 * Why the browser (JCEF) of the IDE this host was built against shows no page, or null when it does; `src/nojcef` holds
 * the build's for an IDE without one. Throws a [LinkageError] where the plugin runs in such an IDE all the same: ask
 * through [browserSource] or [openPageView], which word it.
 */
internal fun whyNoBrowser(): String? = BROWSER_OFF.takeUnless { JBCefApp.isSupported() }

/** A browser for one page, where [whyNoBrowser] has nothing against it. */
internal fun startPageView(request: PageViewRequest): PageView =
  if (request.isHidden) {
    hidden(request)
  } else {
    pageOn(JBCefBrowser(), request)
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
