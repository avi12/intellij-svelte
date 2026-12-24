package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.ui.style.font.FontEdit
import com.avi12.intellijsvelte.ui.style.font.sfnt.FontAxes
import com.avi12.intellijsvelte.ui.style.font.sfnt.FontTables
import java.awt.Font
import java.io.File
import java.util.Collections
import java.util.concurrent.ConcurrentHashMap

// The changed fonts kept: one that moves is another one in every frame
private const val MOST_CHANGED = 64
private const val LOAD_FACTOR = 0.75f

/** The fonts a plugin ships (`@font-face`), each read once: a file's name is the hash of its bytes. */
internal object FontFiles {
  private val loaded by lazy { ConcurrentHashMap<String, Font?>() }
  private val axes by lazy { ConcurrentHashMap<String, Set<String>>() }
  private val changed: MutableMap<Pair<String, FontEdit>, Font?> by lazy {
    Collections.synchronizedMap(
      object : LinkedHashMap<Pair<String, FontEdit>, Font?>(MOST_CHANGED, LOAD_FACTOR, true) {
        override fun removeEldestEntry(eldest: Map.Entry<Pair<String, FontEdit>, Font?>) = size > MOST_CHANGED
      }
    )
  }

  /** The axes a file's font can be moved along, by their tags; none for a font of one shape. */
  fun axesOf(path: String): Set<String> =
    axes.computeIfAbsent(path) {
      val found = runCatching { FontAxes.of(FontTables.read(File(path).readBytes())) }.getOrNull()
      found
        ?.axes
        .orEmpty()
        .map { it.tag }
        .toSet()
    }

  /** The font of the file at [path] with the change [edit] made to it, or null when it is no TrueType or OpenType font. */
  fun load(
    path: String,
    edit: FontEdit = FontEdit()
  ): Font? {
    val isUnchanged = edit == FontEdit()
    if (isUnchanged) {
      return loaded.computeIfAbsent(path) { read(path, edit) }
    }
    return changed.computeIfAbsent(path to edit) { read(path, edit) }
  }

  private fun read(
    path: String,
    edit: FontEdit
  ): Font? {
    val file = File(path)
    val name = "${file.nameWithoutExtension} ${(path to edit).hashCode()}"
    // A collection of fonts has no tables of its own to change, and shows its first font
    return runCatching { Font.createFont(Font.TRUETYPE_FONT, edit.apply(file.readBytes(), name).inputStream()) }
      .recoverCatching { Font.createFont(Font.TRUETYPE_FONT, file) }
      .getOrNull()
  }
}
