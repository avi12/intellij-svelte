package com.avi12.intellijsvelte.ui.widgets.input

import com.avi12.intellijsvelte.icons.IconSources
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.Attribute
import com.intellij.ui.dsl.listCellRenderer.listCellRenderer
import javax.swing.Icon

private const val TEXT = "text"
private const val HEADING = "heading"

/** One item of a combo box, written by the app as its text or as an object with an icon or a group's heading. */
internal class ComboChoice(
  private val text: String,
  val icon: Icon?,
  val heading: String?
) {
  /** What speed search matches. */
  override fun toString() = text

  companion object {
    fun of(value: JsonValue): ComboChoice? {
      value.stringOrNull()?.let { return ComboChoice(it, null, null) }
      val text = value.member(TEXT).stringOrNull() ?: return null
      val named = value.member(Attribute.ICON).stringOrNull()?.let(IconSources::named)
      val icon = named ?: value.member(Attribute.ICON_SRC).stringOrNull()?.let(IconSources::file)
      return ComboChoice(text, icon, value.member(HEADING).stringOrNull())
    }
  }
}

/**
 * The IDE's own list row: the icon, the text, and the separator that titles a group. An empty combo box paints its
 * current value as null, so a row may have none.
 */
internal fun comboChoiceRenderer() =
  listCellRenderer<ComboChoice?> {
    val choice = value ?: return@listCellRenderer
    choice.icon?.let { icon(it) }
    text(choice.toString())
    choice.heading?.let { heading -> separator { text = heading } }
  }
