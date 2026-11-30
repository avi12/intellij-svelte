package com.avi12.intellijsvelte.webview.page

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.webview.assets.WebViewSource
import com.intellij.openapi.Disposable
import javax.swing.JComponent

/**
 * A browser showing one page, as the widget sees it. Nothing here names a class of the IDE's browser (JCEF), so a
 * plugin that shows no web view loads without that dependency.
 */
internal interface PageView : Disposable {
  val component: JComponent

  fun load(
    source: WebViewSource,
    isAutoHeight: Boolean,
    isMicrophoneAllowed: Boolean
  )

  /** Hands data to the page, once it has loaded. */
  fun post(message: JsonValue)
}
