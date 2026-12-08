package com.avi12.intellijsvelte.webview.page

import com.avi12.intellijsvelte.webview.assets.AssetResourceHandler
import com.avi12.intellijsvelte.webview.assets.AssetServer
import org.cef.browser.CefBrowser
import org.cef.browser.CefFrame
import org.cef.callback.CefMediaAccessCallback
import org.cef.handler.CefPermissionHandler
import org.cef.handler.CefRequestHandlerAdapter
import org.cef.handler.CefResourceHandler
import org.cef.handler.CefResourceRequestHandler
import org.cef.handler.CefResourceRequestHandlerAdapter
import org.cef.misc.BoolRef
import org.cef.network.CefRequest
import java.net.URI

/** Answers the requests to [origin] with the files of the page. */
internal class PageRequests(
  private val origin: String,
  private val server: () -> AssetServer?
) : CefRequestHandlerAdapter() {
  /** The path of a request to [origin], without its query; null for a request to anywhere else. */
  private fun localPath(url: String?): String? =
    url?.takeIf { it.startsWith("$origin/") }?.let { runCatching { URI(it).rawPath }.getOrNull() }

  override fun getResourceRequestHandler(
    browser: CefBrowser?,
    frame: CefFrame?,
    request: CefRequest?,
    isNavigation: Boolean,
    isDownload: Boolean,
    requestInitiator: String?,
    disableDefaultHandling: BoolRef?
  ): CefResourceRequestHandler? {
    val assets = server() ?: return null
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

/** Grants a page of [origin] the media the app allows it. */
internal class PagePermissions(
  private val origin: String,
  private val allowedMedia: () -> Int
) : CefPermissionHandler {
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
        allowed = allowedMedia(),
        requestingUrl = requestingUrl,
        localOrigin = origin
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
