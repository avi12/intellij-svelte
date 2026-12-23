package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.ui.style.font.FontEdit
import java.awt.Font
import java.io.File
import java.util.concurrent.ConcurrentHashMap

/** The fonts a plugin ships (`@font-face`), each read once for each change made to it: a file's name is the hash of its bytes. */
internal object FontFiles {
  private val loaded by lazy { ConcurrentHashMap<Pair<String, FontEdit>, Font?>() }

  /** The font of the file at [path], or null when it is not a TrueType or OpenType font. */
  fun load(
    path: String,
    edit: FontEdit = FontEdit()
  ): Font? =
    loaded.computeIfAbsent(path to edit) {
      runCatching { read(File(path), edit) }.getOrNull()
    }

  private fun read(
    file: File,
    edit: FontEdit
  ): Font {
    val isUnchanged = edit == FontEdit()
    if (isUnchanged) {
      return Font.createFont(Font.TRUETYPE_FONT, file)
    }
    return Font.createFont(Font.TRUETYPE_FONT, edit.apply(file.readBytes()).inputStream())
  }
}
