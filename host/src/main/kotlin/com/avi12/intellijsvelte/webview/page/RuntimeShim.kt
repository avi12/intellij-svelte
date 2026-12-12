package com.avi12.intellijsvelte.webview.page

/**
 * What an offscreen document has beside [PageShim]: `chrome.runtime.sendMessage` and `chrome.runtime.onMessage`,
 * over the same `{ id, request }` and `{ id, response }` the plugin's side reads.
 */
internal object RuntimeShim {
  private const val RESOURCE = "/webview/runtime-shim.js"

  /** Read on each call: in a development run the resource folder is the one on disk, and an edit applies live. */
  val SCRIPT: String
    get() {
      val stream = checkNotNull(RuntimeShim::class.java.getResourceAsStream(RESOURCE)) { "$RESOURCE is missing" }
      return stream.use { it.readBytes().toString(Charsets.UTF_8) }
    }
}
