package com.avi12.intellijsvelte.cosmetics

import com.avi12.intellijsvelte.dev.resources.DevResources
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.language.images.ImageIcons
import com.avi12.intellijsvelte.language.images.ImageSource
import com.intellij.icons.AllIcons
import com.intellij.openapi.util.IconLoader
import javax.swing.Icon

/**
 * An icon as the build wrote it: a field of the IDE's icons (`AllIcons.Actions.Execute`) or the resource an image
 * was copied to (`/icons/toy.svg`, whose `_dark` partner the IDE picks in a dark theme).
 */
internal object IconResolver {
  private const val IDE_ICONS = "AllIcons."
  private const val NESTED = "$"
  private const val SEPARATOR = "."

  /** The icon the app sent: the name of an icon of the IDE, or `{ svg }` / `{ png }`; null when it cannot be drawn. */
  fun fromWire(value: JsonValue): Icon? =
    value.stringOrNull()?.let(::resolve) ?: ImageSource.of(value)?.let { ImageIcons.natural(it) }

  fun resolve(spec: String): Icon? =
    when {
      spec.startsWith(IDE_ICONS) -> ideIcon(spec)
      else -> resource(spec)
    }

  /** From the jar; in a development run from the host project on disk, so an edited or added icon shows at once. */
  private fun resource(path: String): Icon =
    DevResources.file(path)?.let { IconLoader.findIcon(it.toUri().toURL()) }
      ?: IconLoader.getIcon(path, IconResolver::class.java)

  private fun ideIcon(spec: String): Icon? =
    runCatching {
      val names = spec.removePrefix(IDE_ICONS).split(SEPARATOR)
      val holderName = (listOf(AllIcons::class.java.name) + names.dropLast(1)).joinToString(NESTED)
      Class.forName(holderName, true, AllIcons::class.java.classLoader).getField(names.last()).get(null) as? Icon
    }.getOrNull()
}
