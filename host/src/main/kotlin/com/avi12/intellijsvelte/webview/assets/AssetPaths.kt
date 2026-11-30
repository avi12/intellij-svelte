package com.avi12.intellijsvelte.webview.assets

import java.net.URI
import java.net.URLDecoder
import java.nio.charset.StandardCharsets
import java.nio.file.Files
import java.nio.file.Path

/** The mapping between the paths of a page's URLs and the files of the one folder it may read. */
internal object AssetPaths {
  private const val SEPARATOR = '/'
  private const val DEFAULT_MIME_TYPE = "application/octet-stream"
  private const val LITERAL_PLUS = "%2B"
  private val MIME_TYPES =
    mapOf(
      "html" to "text/html",
      "htm" to "text/html",
      "js" to "text/javascript",
      "mjs" to "text/javascript",
      "css" to "text/css",
      "json" to "application/json",
      "map" to "application/json",
      "svg" to "image/svg+xml",
      "png" to "image/png",
      "jpg" to "image/jpeg",
      "jpeg" to "image/jpeg",
      "gif" to "image/gif",
      "webp" to "image/webp",
      "ico" to "image/x-icon",
      "woff" to "font/woff",
      "woff2" to "font/woff2",
      "ttf" to "font/ttf",
      "wasm" to "application/wasm",
      "txt" to "text/plain"
    )

  /**
   * The file a URL path names under [root], or null when the path leaves the folder: by `..`, by an absolute
   * path or a drive, or through a link that points outside.
   */
  fun resolve(
    root: Path,
    urlPath: String
  ): Path? {
    val base = root.toAbsolutePath().normalize()
    val candidate =
      runCatching {
        val decoded = URLDecoder.decode(urlPath.replace("+", LITERAL_PLUS), StandardCharsets.UTF_8)
        base.resolve(decoded.trimStart(SEPARATOR)).normalize()
      }.getOrNull()
    val isInside = candidate != null && candidate.startsWith(base) && isRealPathInside(base, candidate)
    return candidate.takeIf { isInside }
  }

  /** The URL path that names [file] under [root], or null for a file outside the folder. */
  fun urlPath(
    root: Path,
    file: Path
  ): String? {
    val base = root.toAbsolutePath().normalize()
    val target = file.toAbsolutePath().normalize()
    if (!target.startsWith(base)) {
      return null
    }
    val relative = base.relativize(target).joinToString(SEPARATOR.toString())
    return URI(null, null, "$SEPARATOR$relative", null).rawPath
  }

  fun mimeType(fileName: String): String =
    MIME_TYPES[fileName.substringAfterLast('.', "").lowercase()] ?: DEFAULT_MIME_TYPE

  private fun isRealPathInside(
    base: Path,
    candidate: Path
  ): Boolean {
    if (!Files.exists(candidate)) {
      return true
    }
    return runCatching { candidate.toRealPath().startsWith(base.toRealPath()) }.getOrDefault(false)
  }
}
