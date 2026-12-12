package com.avi12.intellijsvelte.actions

import com.avi12.intellijsvelte.icons.IconSources
import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.language.images.ImageIcons
import com.avi12.intellijsvelte.language.images.ImageSource
import com.avi12.intellijsvelte.wire.Field
import javax.swing.Icon

/**
 * The icon of an action: an icon of the IDE (`AllIcons.Actions.Execute`), an image file by its absolute path, or a
 * picture (`{ svg }`, `{ png }`, `{ dataUri }`, `{ glyph }`, `{ text }`) drawn at the size of an action's icon.
 */
internal object ActionIcons {
  private const val ICON_SIZE = 16f

  /** The icon a value of the wire names; a name nothing has fails, a picture that cannot be read is null. */
  fun of(value: JsonValue): Icon? =
    value.stringOrNull()?.let(::named) ?: ImageSource.of(value)?.let { ImageIcons.icon(it, ICON_SIZE, ICON_SIZE) }

  private fun named(name: String): Icon =
    IconSources.named(name) ?: IconSources.file(name)
      ?: error("No such icon: $name: use an AllIcons name or an image file")

  /** The pictures the build wrote for the actions whose `icon` is one, by action id; anything unreadable is none. */
  fun parseAll(json: String?): Map<String, Icon> {
    val entries = json?.let { runCatching { JsonReader(it).readDocument() }.getOrNull() } ?: return emptyMap()
    return entries
      .itemsOrEmpty()
      .mapNotNull { entry ->
        val id = entry.member(Field.ID).stringOrNull() ?: return@mapNotNull null
        val icon = ImageSource.of(entry.member(Field.ICON))?.let { ImageIcons.icon(it, ICON_SIZE, ICON_SIZE) }
        icon?.let { id to it }
      }.toMap()
  }

  /** Every picture icon of the plugin's actions, read again when a development run reads the settings anew. */
  val declared: Map<String, Icon> by HostSettings.derived { parseAll(HostSettings.valueOf("actionIcons")) }
}
