package com.avi12.intellijsvelte.icons

import com.avi12.intellijsvelte.language.images.ImageIcons
import com.avi12.intellijsvelte.language.images.ImageSource
import com.intellij.ui.scale.JBUIScale
import com.intellij.util.IconUtil
import java.awt.Color
import java.awt.image.BufferedImage
import java.io.ByteArrayOutputStream
import java.util.Base64
import javax.imageio.ImageIO
import javax.swing.Icon
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.min

/** A picture fitted into a box: a vector one stays vector, a raster one is redrawn as a PNG of the size it is shown at. */
internal data class Fitted(
  val image: ImageSource,
  val width: Float,
  val height: Float
)

/** Draws icons and pictures into PNGs, at no less than twice their logical size so they stay sharp when shown. */
internal object IconImages {
  private const val MINIMUM_SCALE = 2

  private fun scale(): Int = max(MINIMUM_SCALE, ceil(JBUIScale.sysScale()).toInt())

  /** The icon as a square PNG of `size` logical pixels. */
  fun render(
    icon: Icon,
    size: Int
  ): String {
    val pixels = size * scale()
    val scaled = IconUtil.scale(icon, null, pixels.toFloat() / max(1, icon.iconWidth))
    val image = BufferedImage(pixels, pixels, BufferedImage.TYPE_INT_ARGB)
    val graphics = image.createGraphics()
    try {
      graphics.scale(pixels.toDouble() / max(1, scaled.iconWidth), pixels.toDouble() / max(1, scaled.iconHeight))
      scaled.paintIcon(null, graphics, 0, 0)
    } finally {
      graphics.dispose()
    }
    return encode(image)
  }

  /**
   * The picture shrunk into the box, never enlarged; null when it cannot be read. A vector picture is not redrawn,
   * unless it goes on a [background] colour, which fills the box behind any picture.
   */
  fun fit(
    source: ImageSource,
    width: Int,
    height: Int,
    background: Color? = null
  ): Fitted? {
    val natural = ImageIcons.natural(source) ?: return null
    val userScale = JBUIScale.scale(1f)
    val naturalWidth = natural.iconWidth / userScale
    val naturalHeight = natural.iconHeight / userScale
    val ratio = min(1f, min(width / naturalWidth, height / naturalHeight))
    val logicalWidth = naturalWidth * ratio
    val logicalHeight = naturalHeight * ratio
    val sharpness = scale()
    val isKeptAsVector = source is ImageSource.Svg && background == null
    if (isKeptAsVector) {
      return Fitted(source, logicalWidth, logicalHeight)
    }
    val image =
      BufferedImage(
        max(1, (logicalWidth * sharpness).toInt()),
        max(1, (logicalHeight * sharpness).toInt()),
        BufferedImage.TYPE_INT_ARGB
      )
    val graphics = image.createGraphics()
    try {
      background?.let {
        graphics.color = it
        graphics.fillRect(0, 0, image.width, image.height)
      }
      ImageIcons.icon(source, image.width / userScale, image.height / userScale).paintIcon(null, graphics, 0, 0)
    } finally {
      graphics.dispose()
    }
    return Fitted(ImageSource.Png(encode(image)), logicalWidth, logicalHeight)
  }

  private fun encode(image: BufferedImage): String {
    val bytes = ByteArrayOutputStream()
    ImageIO.write(image, "png", bytes)
    return Base64.getEncoder().encodeToString(bytes.toByteArray())
  }
}
