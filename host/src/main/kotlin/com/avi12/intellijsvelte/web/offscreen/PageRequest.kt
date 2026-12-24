package com.avi12.intellijsvelte.web.offscreen

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.webview.assets.WebViewSource
import com.avi12.intellijsvelte.webview.page.MediaDevice
import com.avi12.intellijsvelte.webview.page.PageFit
import com.avi12.intellijsvelte.webview.page.PageView
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.windows.PageField

/** The page a request names, and the devices it is allowed. */
internal class PageRequest(
  private val source: WebViewSource,
  private val allowedMedia: Int
) {
  /** Loads the page into [view], or fails with why it cannot be. */
  fun loadInto(view: PageView) {
    val invalid = source as? WebViewSource.Invalid
    require(invalid == null) { invalid?.reason.orEmpty() }
    view.load(source, PageFit.NONE, allowedMedia)
  }

  companion object {
    fun of(data: JsonValue): PageRequest =
      PageRequest(
        WebViewSource.resolve(data.requireString(Field.URL), null, null),
        MediaDevice.maskOf(data.member(PageField.ALLOW))
      )
  }
}
