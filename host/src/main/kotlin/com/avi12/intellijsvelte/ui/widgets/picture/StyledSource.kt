package com.avi12.intellijsvelte.ui.widgets.picture

import com.avi12.intellijsvelte.language.images.ImageIcons
import com.avi12.intellijsvelte.language.images.ImageSource
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.box.PictureLook
import com.avi12.intellijsvelte.ui.style.box.SvgPaint
import com.intellij.ui.scale.JBUIScale
import java.awt.Graphics2D
import java.awt.Rectangle
import java.awt.RenderingHints

private const val RGB_MASK = 0xFFFFFF

/** A picture as a stylesheet paints it (`fill`, `stroke`) and fits it into its component (`object-fit`). */
internal class StyledSource(
  val written: ImageSource? = null,
  private val paint: SvgPaint = SvgPaint(),
  private val textColor: String? = null,
  val look: PictureLook = PictureLook()
) {
  private val sources =
    listOfNotNull(written).map { source ->
      (source as? ImageSource.Svg)?.let { ImageSource.Svg(paint.applyTo(it.source, textColor)) } ?: source
    }

  val shown = sources.firstOrNull()

  /** The picture at the size it has by itself. */
  val natural = sources.firstNotNullOfOrNull(ImageIcons::natural)

  fun of(source: ImageSource?) = StyledSource(source, paint, textColor, look)

  fun paintedAs(style: Style): StyledSource {
    val text = style.color?.let { "#%06x".format(it and RGB_MASK) }
    return StyledSource(written, style.effects.box.svg, text, style.effects.box.pictures)
  }

  /** Draws the picture at [place], as [playback] has it at the moment when it plays. */
  fun paint(
    canvas: Graphics2D,
    place: FittedPicture,
    playback: SvgPlayback?
  ) {
    val icon = shown ?: return
    val scale = JBUIScale.scale(1f)
    val width = place.area.width.toFloat()
    val height = place.area.height.toFloat()
    if (look.isPixelated) {
      canvas.setRenderingHint(
        RenderingHints.KEY_INTERPOLATION,
        RenderingHints.VALUE_INTERPOLATION_NEAREST_NEIGHBOR
      )
    }
    canvas.clip(place.box)
    canvas.translate(place.area.x, place.area.y)
    playback?.paint(canvas, width, height)
      ?: ImageIcons.icon(icon, width / scale, height / scale).paintIcon(null, canvas, 0, 0)
  }

  /** Where the picture goes in [room] as the stylesheet says, null when it says nothing of it. */
  fun fittedInto(room: Rectangle): FittedPicture? {
    val own = natural
    val isFitted = look.fit != null || look.view != null
    return own?.takeIf { isFitted }?.let { look.fitted(it.iconWidth.toDouble(), it.iconHeight.toDouble(), room) }
  }
}
