package com.avi12.intellijsvelte.language.images

/** A picture that was written into HTML as a `data:` URL, and the name the HTML refers to it by now. */
internal data class DataImage(
  val key: String,
  val mediaType: String,
  val isBase64: Boolean,
  val payload: String
)

/** HTML whose `data:` pictures were taken out, each `src` now holding the key of one of [images]. */
internal data class ExtractedHtml(
  val html: String,
  val images: List<DataImage>
)

/**
 * The documentation popup draws pictures it is handed by name, not `data:` URLs, so each `src="data:..."` is
 * replaced by a key shaped as a URL (the popup parses `src` as one) and the picture is returned beside the HTML.
 */
internal object DataImages {
  private const val KEY_PREFIX = "https://intellij-svelte.invalid/image-"
  private const val BASE64_MARK = ";base64"
  private const val PAYLOAD_GROUP = 4
  private val dataSource = Regex("""(\ssrc\s*=\s*)(["'])data:([^,"']*),(.*?)\2""", RegexOption.IGNORE_CASE)

  fun extract(html: String): ExtractedHtml {
    val images = mutableListOf<DataImage>()
    val rewritten =
      dataSource.replace(html) { match ->
        val (attribute, quote, header) = match.destructured
        val key = "$KEY_PREFIX${images.size}"
        val isBase64 = header.endsWith(BASE64_MARK, ignoreCase = true)
        val mediaType = header.substringBefore(';').trim().lowercase()
        images += DataImage(key, mediaType, isBase64, match.groupValues[PAYLOAD_GROUP])
        "$attribute$quote$key$quote"
      }
    return ExtractedHtml(rewritten, images)
  }
}
