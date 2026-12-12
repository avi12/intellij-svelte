package com.avi12.intellijsvelte.language.images

import java.net.URLDecoder
import java.util.Base64

/**
 * The documentation popup draws every `<img>` itself and reads a `data:` source from the tag, so a picture stays in
 * the HTML as a base64 `data:` URL; it never takes a key into an image map (it would try the key as an address). A
 * source that is not base64 (URL-encoded text) is turned into base64, the one form every popup version reads.
 */
internal object DocumentationImages {
  private const val BASE64_MARK = ";base64"
  private const val ATTRIBUTE = 1
  private const val QUOTE = 2
  private const val HEADER = 3
  private const val PAYLOAD = 4
  private val dataSource = Regex("""(\ssrc\s*=\s*)(["'])data:([^,"']*),(.*?)\2""", RegexOption.IGNORE_CASE)

  fun inline(html: String): String =
    dataSource.replace(html) { match ->
      val groups = match.groupValues
      val header = groups[HEADER]
      if (header.endsWith(BASE64_MARK, ignoreCase = true)) {
        return@replace match.value
      }
      val bytes = URLDecoder.decode(groups[PAYLOAD], Charsets.UTF_8).toByteArray()
      val encoded = Base64.getEncoder().encodeToString(bytes)
      "${groups[ATTRIBUTE]}${groups[QUOTE]}data:$header$BASE64_MARK,$encoded${groups[QUOTE]}"
    }
}
