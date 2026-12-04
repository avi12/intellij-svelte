package com.avi12.intellijsvelte.webview.assets

import com.avi12.intellijsvelte.web.runtime.pathOfAddress
import java.nio.file.Files
import java.nio.file.Path

/** What a web view shows, worked out from its `src`, `html` and `assetsRoot`. */
internal sealed interface WebViewSource {
  data object Empty : WebViewSource

  data class Remote(
    val url: String
  ) : WebViewSource

  /**
   * A page served from memory: [entry] is the URL path of the page, [html] its text when the app gave it instead
   * of a file, and [root] the one folder files are read from (none: the page stands alone).
   */
  data class Local(
    val root: Path?,
    val entry: String,
    val html: String?
  ) : WebViewSource

  data class Invalid(
    val reason: String
  ) : WebViewSource

  companion object {
    private const val INDEX = "index.html"
    private val REMOTE = Regex("^https?://", RegexOption.IGNORE_CASE)

    fun resolve(
      sourceAddress: String?,
      html: String?,
      assetsRoot: String?
    ): WebViewSource {
      val root = assetsRoot?.takeIf { it.isNotBlank() }
      return when {
        html != null -> inline(html, root)
        sourceAddress.isNullOrBlank() -> Empty
        REMOTE.containsMatchIn(sourceAddress) -> Remote(sourceAddress)
        else -> local(sourceAddress, root)
      }
    }

    private fun local(
      path: String,
      root: String?
    ): WebViewSource =
      runCatching {
        file(pathOfAddress(path), root?.let(::pathOfAddress))
      }.getOrElse { Invalid("'$path' is not a path") }

    private fun inline(
      html: String,
      root: String?
    ): WebViewSource =
      runCatching { Local(root?.let(::pathOfAddress), "/$INDEX", html) }.getOrElse { Invalid("'$root' is not a path") }

    private fun file(
      path: Path,
      assetsRoot: Path?
    ): WebViewSource {
      if (!path.isAbsolute) {
        return Invalid("src must be an absolute path or an http(s) URL, and '$path' is neither")
      }
      val page = path.resolve(INDEX).takeIf { Files.isDirectory(path) } ?: path
      if (!Files.isRegularFile(page)) {
        return Invalid("No such page: $page")
      }
      val root = assetsRoot ?: page.parent
      val entry = AssetPaths.urlPath(root, page) ?: return Invalid("$page is outside assetsRoot ($root)")
      return Local(root, entry, null)
    }
  }
}
