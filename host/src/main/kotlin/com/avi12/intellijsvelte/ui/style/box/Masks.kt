package com.avi12.intellijsvelte.ui.style.box

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.effects.BackgroundImage
import com.avi12.intellijsvelte.ui.style.effects.BackgroundLayer
import com.avi12.intellijsvelte.ui.style.effects.BackgroundSize
import com.avi12.intellijsvelte.ui.style.effects.LayerLists
import com.avi12.intellijsvelte.ui.style.effects.Point
import com.avi12.intellijsvelte.ui.style.effects.Tiling

private const val LUMINANCE = "luminance"

/** `mask-composite`: how a mask is put together with those below it. */
internal enum class MaskComposite(
  val wireName: String
) {
  ADD("add"),
  SUBTRACT("subtract"),
  INTERSECT("intersect"),
  EXCLUDE("exclude")
}

/** One layer of `mask-image`: a picture placed as a background's is, and how much of the element it lets show. */
internal data class MaskLayer(
  /** Null is a `none` in the list, which hides all it covers. */
  val picture: BackgroundLayer?,
  val composite: MaskComposite = MaskComposite.ADD,
  /** Whether the lightness of the picture counts rather than its opacity. */
  val isLuminance: Boolean = false
) {
  companion object {
    /** The layers, the first on top; none when no picture is named. */
    fun parse(json: JsonValue): List<MaskLayer> {
      val lists = LayerLists(json)
      val layers =
        json.member(StyleKey.MASK_IMAGE).itemsOrEmpty().mapIndexed { index, written ->
          val composite = lists.at(StyleKey.MASK_COMPOSITE, index)?.stringOrNull()
          MaskLayer(
            picture = BackgroundImage.of(written)?.let { picture(it, lists, index) },
            composite = MaskComposite.entries.firstOrNull { it.wireName == composite } ?: MaskComposite.ADD,
            isLuminance = lists.at(StyleKey.MASK_MODE, index)?.stringOrNull() == LUMINANCE
          )
        }
      return layers.takeIf { all -> all.any { it.picture != null } }.orEmpty()
    }

    private fun picture(
      image: BackgroundImage,
      lists: LayerLists,
      index: Int
    ) = BackgroundLayer(
      image = image,
      size = lists.at(StyleKey.MASK_SIZE, index)?.let(BackgroundSize::of) ?: BackgroundSize.Sides(null, null),
      position = lists.at(StyleKey.MASK_POSITION, index)?.let { Point.of(it, Point.TOP_LEFT) } ?: Point.TOP_LEFT,
      tiling = Tiling.of(lists.at(StyleKey.MASK_REPEAT, index)?.stringOrNull()),
      origin = lists.at(StyleKey.MASK_ORIGIN, index)?.let(BoxArea::of) ?: BoxArea.BORDER,
      clip = lists.at(StyleKey.MASK_CLIP, index)?.let(BoxArea::of) ?: BoxArea.BORDER
    )
  }
}
