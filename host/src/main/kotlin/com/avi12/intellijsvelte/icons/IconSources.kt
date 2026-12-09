package com.avi12.intellijsvelte.icons

import com.avi12.intellijsvelte.web.runtime.pathOfAddress
import com.intellij.icons.AllIcons
import com.intellij.openapi.util.IconLoader
import java.nio.file.Files
import javax.swing.Icon

/** Finds an icon by what names it: a platform icon by name, or an SVG or PNG file by path, themed by the IDE. */
internal object IconSources {
  private val extensions = setOf("svg", "png", "gif")

  fun named(name: String): Icon? {
    val field = IconNames.parse(name) ?: return null
    return runCatching {
      Class
        .forName(field.className, true, AllIcons::class.java.classLoader)
        .getField(field.fieldName)
        .get(null) as? Icon
    }.getOrNull()
  }

  /** An icon of a file; the IDE picks its `_dark` sibling in a dark theme and scales an SVG with the display. */
  fun file(path: String): Icon? {
    val file = runCatching { pathOfAddress(path) }.getOrNull() ?: return null
    val extension = file.toString().substringAfterLast('.', "").lowercase()
    val isImage = extension in extensions
    val isUnreadable = !isImage || !Files.isRegularFile(file)
    if (isUnreadable) {
      return null
    }
    // Not from the IDE's cache, which is by address: the file is read as it is now each time it is named
    return runCatching { IconLoader.findIcon(file.toUri().toURL(), false) }.getOrNull()
  }
}
