package com.avi12.intellijsvelte.ui.paint.effects

import com.avi12.intellijsvelte.ui.paint.box.BoxFrame
import com.avi12.intellijsvelte.ui.paint.layer.AlphaLayer
import com.avi12.intellijsvelte.ui.paint.layer.change
import com.avi12.intellijsvelte.ui.paint.layer.cut
import com.avi12.intellijsvelte.ui.paint.layer.mask
import com.avi12.intellijsvelte.ui.paint.picture.LayerPainter
import com.avi12.intellijsvelte.ui.paint.picture.NineSlicePainter
import com.avi12.intellijsvelte.ui.paint.picture.PicturePainter
import com.avi12.intellijsvelte.ui.style.box.BoxArea
import com.avi12.intellijsvelte.ui.style.box.MaskComposite
import com.avi12.intellijsvelte.ui.style.box.MaskLayer
import com.avi12.intellijsvelte.ui.style.box.NineSlice
import java.awt.AlphaComposite

private const val ALPHA_SHIFT = 24
private const val RED_SHIFT = 16
private const val GREEN_SHIFT = 8
private const val CHANNEL = 255
private const val RED_LIGHT = 0.2126
private const val GREEN_LIGHT = 0.7152
private const val BLUE_LIGHT = 0.0722

private val COMPOSITES =
  mapOf(
    MaskComposite.ADD to AlphaComposite.SrcOver,
    MaskComposite.SUBTRACT to AlphaComposite.SrcOut,
    MaskComposite.INTERSECT to AlphaComposite.SrcIn,
    MaskComposite.EXCLUDE to AlphaComposite.Xor
  )

/** Takes away what the masks of an element hide. */
internal class MaskPainter(
  private val frame: BoxFrame,
  private val pictures: PicturePainter
) {
  fun apply(
    layer: AlphaLayer,
    masks: List<MaskLayer>
  ) {
    if (masks.isEmpty()) {
      return
    }
    // The last one is at the bottom, and each other is put together with all below it
    val whole = maskOf(layer, masks.last())
    masks.dropLast(1).asReversed().forEach { mask ->
      whole.put(maskOf(layer, mask), COMPOSITES.getValue(mask.composite))
    }
    layer.mask(whole)
  }

  private fun maskOf(
    like: AlphaLayer,
    mask: MaskLayer
  ): AlphaLayer {
    val layer = AlphaLayer(like.area, like.density)
    val picture = mask.picture ?: return layer
    val isUnlimited = picture.clip == BoxArea.NONE
    layer.fill { LayerPainter(pictures).paint(it, picture, frame.area(picture.origin), like.area) }
    if (!isUnlimited) {
      layer.cut(frame.outline(picture.clip))
    }
    if (mask.isLuminance) {
      layer.change(::lightness)
    }
    return layer
  }

  /** `mask-border`: the same with a picture cut in nine. */
  fun apply(
    layer: AlphaLayer,
    slice: NineSlice
  ) {
    val mask = AlphaLayer(layer.area, layer.density)
    mask.fill { NineSlicePainter(pictures).paint(it, slice, frame.rectangle, frame.widths) }
    if (slice.isLuminance) {
      mask.change(::lightness)
    }
    layer.mask(mask)
  }

  // As opaque as it is light, and as it is opaque
  private fun lightness(pixel: Int): Int {
    val red = pixel ushr RED_SHIFT and CHANNEL
    val green = pixel ushr GREEN_SHIFT and CHANNEL
    val blue = pixel and CHANNEL
    val light = (red * RED_LIGHT + green * GREEN_LIGHT + blue * BLUE_LIGHT) / CHANNEL
    return ((pixel ushr ALPHA_SHIFT) * light).toInt() shl ALPHA_SHIFT
  }
}
