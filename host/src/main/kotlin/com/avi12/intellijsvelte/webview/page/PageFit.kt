package com.avi12.intellijsvelte.webview.page

import com.avi12.intellijsvelte.ui.style.FrameSide

/** Which side of a web view follows the size of the page in it. */
internal enum class PageFit {
  NONE,
  HEIGHT,
  WIDTH;

  companion object {
    /** What the style says (`frame-sizing`), else the `isAutoHeight` attribute. */
    fun of(
      side: FrameSide?,
      isAutoHeight: Boolean
    ): PageFit =
      when (side) {
        FrameSide.HEIGHT -> HEIGHT
        FrameSide.WIDTH -> WIDTH
        null -> HEIGHT.takeIf { isAutoHeight } ?: NONE
      }
  }
}
