package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.style.Alignment

/** How far into its spare space an alignment puts a child. */
internal fun alignedOffset(
  alignment: Alignment,
  spare: Int
): Int =
  when (alignment) {
    Alignment.CENTER -> spare / 2
    Alignment.END -> spare
    else -> 0
  }
