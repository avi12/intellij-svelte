package com.avi12.intellijsvelte.web.offscreen

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.webview.assets.WebViewSource
import com.avi12.intellijsvelte.webview.page.MediaDevice
import com.avi12.intellijsvelte.webview.page.PageView
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.PageField

private const val MISSING_DEPENDENCY =
  "This plugin does not depend on the IDE's browser: add \"com.intellij.modules.jcef\" to manifest.depends in " +
    "intellij-svelte.config.ts"

/** The page a request names, and the devices it is allowed. */
internal class PageRequest(
  private val source: WebViewSource,
  private val allowedMedia: Int
) {
  /** Loads the page into [view]; answers why it cannot be, or null. */
  fun loadInto(view: PageView): String? {
    if (source is WebViewSource.Invalid) {
      return source.reason
    }
    view.load(source, false, allowedMedia)
    return null
  }

  companion object {
    fun of(data: JsonValue): PageRequest =
      PageRequest(
        WebViewSource.resolve(data.requireString(Field.URL), null, null),
        MediaDevice.maskOf(data.member(PageField.ALLOW))
      )
  }
}

/** Why a browser could not be made, as the app is told. */
internal fun browserRefusal(failure: Throwable): String =
  MISSING_DEPENDENCY.takeIf { failure is LinkageError } ?: failure.message.orEmpty()

internal fun failureAnswer(failure: String?): JsonValue = jsonObject(Field.FAILURE to failure.toJson())
