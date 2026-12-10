package com.avi12.intellijsvelte.ui.widgets.collection.tree

import com.intellij.ui.tree.ui.Control

/** The IDE's usual tree, except that a leaf begins where its parent's arrow does. */
internal object UnindentedLeaves : Control.Painter by Control.Painter.DEFAULT {
  override fun getRendererOffset(
    control: Control,
    depth: Int,
    leaf: Boolean
  ): Int {
    if (!leaf) {
      return Control.Painter.DEFAULT.getRendererOffset(control, depth, false)
    }
    return Control.Painter.DEFAULT.getControlOffset(control, maxOf(depth - 1, 1), false)
  }
}
