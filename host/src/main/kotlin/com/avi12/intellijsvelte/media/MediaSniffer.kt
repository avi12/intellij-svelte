package com.avi12.intellijsvelte.media

/**
 * What a picture or video is, from its first bytes and never its file name. The signatures are generated from the
 * Rust sniffer's table (`MediaSignatures.kt`, `bun run gen:sniff`), so this and `native/crates/media-sniff` decide
 * alike; only the walk over them is written twice.
 */
internal object MediaSniffer {
  /** The kind of [head], the first bytes of a file; null when they are no supported media. */
  fun sniff(head: ByteArray): MediaKind? {
    val start = head.copyOf(minOf(head.size, MediaSignatures.HEAD_LIMIT))
    return container(start) ?: MediaKind.SVG.takeIf { SvgSniffer.isSvg(start) }
  }

  private fun container(head: ByteArray): MediaKind? {
    MediaSignatures.PREFIXES.firstOrNull { head.startsWith(it.bytes) }?.let { return it.kind }
    return when {
      head.startsWith(MediaSignatures.EBML_MAGIC) -> ebml(head)
      head.startsWith(MediaSignatures.RIFF_MAGIC) -> riff(head)
      hasFtyp(head) -> ftyp(head)
      isIco(head) -> MediaKind.ICO
      isBmp(head) -> MediaKind.BMP
      else -> null
    }
  }

  private fun hasFtyp(head: ByteArray) =
    head.slice(MediaSignatures.BOX_SIZE_LEN, MediaSignatures.BRAND_LEN)?.contentEquals(MediaSignatures.FTYP_TYPE) ==
      true

  private fun isIco(head: ByteArray): Boolean {
    val count = head.getOrNull(MediaSignatures.ICO_COUNT_AT) ?: return false
    return MediaSignatures.ICO_MAGICS.any { head.startsWith(it) } && count > 0
  }

  private fun isBmp(head: ByteArray): Boolean {
    val reserved = head.slice(MediaSignatures.BMP_RESERVED_AT, MediaSignatures.BMP_RESERVED_LEN) ?: return false
    val isLongEnough = head.size >= MediaSignatures.BMP_MIN_LEN
    return head.startsWith(MediaSignatures.BMP_MAGIC) && isLongEnough && reserved.all { it == 0.toByte() }
  }

  private fun riff(head: ByteArray): MediaKind? {
    val form = head.slice(MediaSignatures.RIFF_FORM_AT, MediaSignatures.RIFF_FORM_END - MediaSignatures.RIFF_FORM_AT)
    return MediaSignatures.RIFF_FORMS.firstOrNull { it.bytes.contentEquals(form) }?.kind
  }

  private fun ebml(head: ByteArray): MediaKind {
    val window = head.copyOf(minOf(head.size, MediaSignatures.EBML_WINDOW))
    val isWebm = window.indexOf(MediaSignatures.EBML_WEBM_DOCTYPE) >= 0
    return when {
      isWebm -> MediaKind.WEBM
      else -> MediaKind.MATROSKA
    }
  }

  private fun brandKind(brand: ByteArray) = MediaSignatures.BRANDS.firstOrNull { it.bytes.contentEquals(brand) }?.kind

  // The major brand decides; an image brand names no codec, so a compatible brand (avif or heic) says which picture
  private fun ftyp(head: ByteArray): MediaKind? {
    val major = head.slice(MediaSignatures.FTYP_MAJOR_AT, MediaSignatures.BRAND_LEN) ?: return null
    brandKind(major)?.let { return it }
    val isImageBrand = MediaSignatures.IMAGE_BRANDS.any { it.contentEquals(major) }
    if (!isImageBrand) {
      return null
    }
    val declared = head.slice(0, MediaSignatures.BOX_SIZE_LEN)?.bigEndian() ?: return null
    val end = minOf(declared, head.size.toLong()).toInt()
    val lastBrand = end - MediaSignatures.BRAND_LEN
    val found =
      (MediaSignatures.FTYP_BRANDS_AT..lastBrand step MediaSignatures.BRAND_LEN)
        .mapNotNull { at -> brandKind(head.copyOfRange(at, at + MediaSignatures.BRAND_LEN)) }
        .firstOrNull { it == MediaKind.AVIF || it == MediaKind.HEIC }
    return found ?: MediaSignatures.IMAGE_BRAND_FALLBACK
  }
}
