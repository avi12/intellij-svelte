package com.avi12.intellijsvelte.ui.widgets

import com.avi12.intellijsvelte.icons.IconSources
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import javax.swing.Icon

/**
 * The `icon` (a platform icon's name) and `iconSrc` (an image file's path) of a widget, resolved to the one icon
 * the widget shows; the name wins when both are set, and a name nothing answers to leaves the widget with no icon.
 */
internal class WidgetIcon(
  private val apply: (Icon?) -> Unit
) {
  private var name: String? = null
  private var path: String? = null
  var current: Icon? = null
    private set

  val attributes: Map<String, AttributeSetter>
    get() =
      mapOf(
        Attribute.ICON to {
          name = it.stringOrNull()
          refresh()
        },
        Attribute.ICON_SRC to {
          path = it.stringOrNull()
          refresh()
        }
      )

  private fun refresh() {
    current = name?.let(IconSources::named) ?: path?.let(IconSources::file)
    apply(current)
  }
}
