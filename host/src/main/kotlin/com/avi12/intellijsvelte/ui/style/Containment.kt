package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import kotlin.math.roundToInt

/** Which sides of a panel its content has no say in (`contain`, `content-visibility`), and what they are instead. */
internal data class Containment(
  val isWidthOwn: Boolean = false,
  val isHeightOwn: Boolean = false,
  /** `contain-intrinsic-width` and `-height`, in CSS pixels. */
  val width: Int = 0,
  val height: Int = 0,
  /** `content-visibility: hidden`: nothing in the panel shows. */
  val isContentHidden: Boolean = false
) {
  companion object {
    private const val SIZE = "size"
    private const val INLINE_SIZE = "inline-size"
    private const val HIDDEN = "hidden"

    fun parse(json: JsonValue): Containment {
      fun pixels(key: String) = json.member(key).doubleOrNull()?.roundToInt() ?: 0
      val contained = json.member(StyleKey.CONTAIN).stringOrNull()
      val isHidden = json.member(StyleKey.CONTENT_VISIBILITY).stringOrNull() == HIDDEN
      return Containment(
        isWidthOwn = isHidden || contained == SIZE || contained == INLINE_SIZE,
        isHeightOwn = isHidden || contained == SIZE,
        width = pixels(StyleKey.CONTAIN_INTRINSIC_WIDTH),
        height = pixels(StyleKey.CONTAIN_INTRINSIC_HEIGHT),
        isContentHidden = isHidden
      )
    }
  }
}
