package com.avi12.intellijsvelte.webview.assets

import com.avi12.intellijsvelte.webview.page.PageShim
import java.nio.file.Files

/** One answer to a page's request: the status, the type and the bytes. */
internal class AssetResponse(
  val status: Int,
  val mimeType: String,
  val body: ByteArray
)

/**
 * Answers the requests of a local page from memory and from its one folder, never from anywhere else on the disk.
 * Every HTML answer starts with the page script, which [shim] makes anew for each.
 */
internal class AssetServer(
  private val source: WebViewSource.Local,
  private val shim: () -> String
) {
  /** The answer for a URL path (still percent-encoded, without query or fragment). */
  fun respond(urlPath: String): AssetResponse {
    val isInlinePage = source.html != null && urlPath == source.entry
    if (isInlinePage) {
      return page(source.html.orEmpty())
    }
    val root = source.root ?: return refusal(NOT_FOUND, "No such file: $urlPath")
    val file = AssetPaths.resolve(root, urlPath) ?: return refusal(FORBIDDEN, "$urlPath is outside the assets root")
    if (!Files.isRegularFile(file)) {
      return refusal(NOT_FOUND, "No such file: $urlPath")
    }
    val mimeType = AssetPaths.mimeType(file.fileName.toString())
    val body = Files.readAllBytes(file)
    val isPage = mimeType == HTML
    if (isPage) {
      return page(body.toString(Charsets.UTF_8))
    }
    return AssetResponse(OK, mimeType, body)
  }

  private fun page(html: String): AssetResponse =
    AssetResponse(OK, HTML, PageShim.inject(html, shim()).toByteArray(Charsets.UTF_8))

  private fun refusal(
    status: Int,
    reason: String
  ): AssetResponse = AssetResponse(status, TEXT, reason.toByteArray(Charsets.UTF_8))

  private companion object {
    const val OK = 200
    const val FORBIDDEN = 403
    const val NOT_FOUND = 404
    const val HTML = "text/html"
    const val TEXT = "text/plain"
  }
}
