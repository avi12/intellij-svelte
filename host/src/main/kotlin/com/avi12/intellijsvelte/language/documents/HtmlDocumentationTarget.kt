package com.avi12.intellijsvelte.language.documents

import com.avi12.intellijsvelte.language.images.DataImage
import com.avi12.intellijsvelte.language.images.DataImages
import com.avi12.intellijsvelte.language.images.ImageIcons
import com.avi12.intellijsvelte.language.images.ImageSource
import com.intellij.model.Pointer
import com.intellij.platform.backend.documentation.DocumentationResult
import com.intellij.platform.backend.documentation.DocumentationTarget
import com.intellij.platform.backend.presentation.TargetPresentation
import com.intellij.util.ui.ImageUtil
import java.awt.Image
import java.awt.image.BufferedImage
import java.net.URLDecoder
import java.util.Base64
import javax.imageio.ImageIO

/** Documentation the app wrote as HTML, for the popup of a hover or of a completion row. */
internal class HtmlDocumentationTarget(
  private val title: String,
  private val html: String
) : DocumentationTarget {
  override fun createPointer(): Pointer<out DocumentationTarget> = Pointer.hardPointer(this)

  override fun computePresentation(): TargetPresentation = TargetPresentation.builder(title).presentation()

  override fun computeDocumentation(): DocumentationResult {
    val extracted = DataImages.extract(html)
    val images = extracted.images.mapNotNull { image -> decode(image)?.let { image.key to it } }.toMap()
    return DocumentationResult.documentation(extracted.html).images(images)
  }

  private fun decode(image: DataImage): Image? =
    runCatching {
      val bytes =
        if (image.isBase64) {
          Base64.getMimeDecoder().decode(image.payload)
        } else {
          URLDecoder.decode(image.payload, Charsets.UTF_8).toByteArray()
        }
      when (image.mediaType) {
        SVG_MEDIA_TYPE -> rasterize(bytes)
        else -> ImageIO.read(bytes.inputStream())
      }
    }.getOrNull()

  /** The popup takes bitmaps only, so an SVG is drawn once onto an image that has the display's scale. */
  private fun rasterize(svg: ByteArray): Image? {
    val icon = ImageIcons.natural(ImageSource.Svg(svg.toString(Charsets.UTF_8))) ?: return null
    val image = ImageUtil.createImage(icon.iconWidth, icon.iconHeight, BufferedImage.TYPE_INT_ARGB)
    val canvas = image.createGraphics()
    try {
      icon.paintIcon(null, canvas, 0, 0)
    } finally {
      canvas.dispose()
    }
    return image
  }

  private companion object {
    const val SVG_MEDIA_TYPE = "image/svg+xml"
  }
}
