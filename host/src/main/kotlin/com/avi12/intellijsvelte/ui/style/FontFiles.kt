package com.avi12.intellijsvelte.ui.style

import java.awt.Font
import java.io.File
import java.util.concurrent.ConcurrentHashMap

/** The fonts a plugin ships (`@font-face`), each read once: the file's name is the hash of its bytes. */
internal object FontFiles {
  private val loaded by lazy { ConcurrentHashMap<String, Font>() }

  /** The font of the file at [path], or null when it is not a TrueType or OpenType font. */
  fun load(path: String): Font? =
    loaded[path]
      ?: runCatching { Font.createFont(Font.TRUETYPE_FONT, File(path)) }
        .getOrNull()
        ?.also { loaded[path] = it }
}
