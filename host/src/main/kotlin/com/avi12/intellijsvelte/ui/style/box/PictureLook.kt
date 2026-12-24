package com.avi12.intellijsvelte.ui.style.box

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.effects.Point

private val PIXELATED = setOf("pixelated", "crisp-edges")
private const val AS_STORED = "none"

/** `object-fit`: how a picture fills the box of the component that shows it. */
internal enum class ObjectFit(
  val wireName: String
) {
  FILL("fill"),
  CONTAIN("contain"),
  COVER("cover"),
  NONE("none"),
  SCALE_DOWN("scale-down")
}

/** How the pictures of an element are drawn: smoothed or not, turned upright or not, and how one fits its component. */
internal data class PictureLook(
  /** Whether an enlarged picture shows its pixels rather than a smooth blend of them. */
  val isPixelated: Boolean = false,
  /** Whether a photo is turned as the camera noted. */
  val isOriented: Boolean = true,
  /** Null leaves the component its own way: never larger than the picture is by itself. */
  val fit: ObjectFit? = null,
  val position: Point = Point.CENTER,
  /** The part of the picture that is shown, the whole of it when null. */
  val view: BasicShape.Inset? = null
) {
  companion object {
    fun parse(json: JsonValue): PictureLook {
      val fit = json.member(StyleKey.OBJECT_FIT).stringOrNull()
      return PictureLook(
        isPixelated = json.member(StyleKey.IMAGE_RENDERING).stringOrNull() in PIXELATED,
        isOriented = json.member(StyleKey.IMAGE_ORIENTATION).stringOrNull() != AS_STORED,
        fit = ObjectFit.entries.firstOrNull { it.wireName == fit },
        position = Point.of(json.member(StyleKey.OBJECT_POSITION)),
        view = BasicShape.of(json.member(StyleKey.OBJECT_VIEW_BOX)) as? BasicShape.Inset
      )
    }
  }
}
