package com.avi12.intellijsvelte.ui.style.columns

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.box.BoxArea
import com.avi12.intellijsvelte.ui.style.box.ShapeInBox
import com.avi12.intellijsvelte.ui.style.effects.BackgroundImage
import com.avi12.intellijsvelte.ui.style.length.Length

/** `shape-outside`: the outline of a float that what is beside it follows, instead of the edge of its box. */
internal data class FloatShape(
  val outline: ShapeInBox?,
  /** What this picture covers of the float's content is its outline. */
  val picture: BackgroundImage? = null,
  /** `shape-margin`: how far the rest stays from the outline, a share being of the panel's width. */
  val margin: Length? = null,
  /** `shape-image-threshold`: how opaque the picture is where it counts, from 0 to 1. */
  val threshold: Double = 0.0
) {
  companion object {
    fun parse(json: JsonValue): FloatShape? {
      val written = json.member(StyleKey.SHAPE_OUTSIDE)
      val outline = ShapeInBox.of(written, BoxArea.MARGIN)
      val picture = BackgroundImage.of(written.member("image"))
      val isWritten = outline != null || picture != null
      if (!isWritten) {
        return null
      }
      return FloatShape(
        outline,
        picture,
        Length.of(json.member(StyleKey.SHAPE_MARGIN)),
        json.member(StyleKey.SHAPE_IMAGE_THRESHOLD).doubleOrNull() ?: 0.0
      )
    }
  }
}
