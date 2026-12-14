package com.avi12.intellijsvelte.language.images

import java.net.URLDecoder
import java.util.Base64

/**
 * The documentation popup draws every `<img>` itself and reads a `data:` source from the tag, so a picture stays in
 * the HTML as a base64 `data:` URL; it never takes a key into an image map (it would try the key as an address). A
 * source that is not base64 (URL-encoded text) is turned into base64, the one form every popup version reads. An SVG
 * gets the IDE's UI font for its words ([svgWithIdeFont]), whichever form it came in.
 */
internal object DocumentationImages {
  private const val BASE64_MARK = ";base64"
  private const val SVG_TYPE = "image/svg+xml"
  private const val ATTRIBUTE = 1
  private const val QUOTE = 2
  private const val HEADER = 3
  private const val PAYLOAD = 4
  private val dataSource = Regex("""(\ssrc\s*=\s*)(["'])data:([^,"']*),(.*?)\2""", RegexOption.IGNORE_CASE)

  fun inline(
    html: String,
    fontFamily: () -> String = ::uiFontFamily
  ): String =
    dataSource.replace(html) { match ->
      val groups = match.groupValues
      val header = groups[HEADER]
      val isBase64 = header.endsWith(BASE64_MARK, ignoreCase = true)
      val isSvg = header.startsWith(SVG_TYPE, ignoreCase = true)
      val isKeptAsIs = isBase64 && !isSvg
      if (isKeptAsIs) {
        return@replace match.value
      }
      val text =
        if (isBase64) {
          String(Base64.getDecoder().decode(groups[PAYLOAD]), Charsets.UTF_8)
        } else {
          URLDecoder.decode(groups[PAYLOAD], Charsets.UTF_8)
        }
      val typeset =
        if (isSvg) {
          svgWithIdeFont(text, fontFamily())
        } else {
          text
        }
      val encoded = Base64.getEncoder().encodeToString(typeset.toByteArray(Charsets.UTF_8))
      val base64Header =
        if (isBase64) {
          header
        } else {
          "$header$BASE64_MARK"
        }
      "${groups[ATTRIBUTE]}${groups[QUOTE]}data:$base64Header,$encoded${groups[QUOTE]}"
    }
}
