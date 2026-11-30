package com.avi12.intellijsvelte.statusbar

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field

/** How the app wants one status bar widget to look. */
internal data class WidgetState(
  val text: String? = null,
  val tooltip: String? = null,
  val icon: String? = null,
  val isVisible: Boolean = true
) {
  /**
   * What the widget looks like after the app's update: a part the update leaves out keeps what it had, and a part it
   * sends as `null` is cleared.
   */
  fun updatedBy(update: JsonValue): WidgetState =
    WidgetState(
      text = textPart(update, Field.TEXT, text),
      tooltip = textPart(update, Field.TOOLTIP, tooltip),
      icon = textPart(update, Field.ICON, icon),
      isVisible = update.member(Field.IS_VISIBLE).booleanOrNull() ?: isVisible
    )

  private fun textPart(
    update: JsonValue,
    name: String,
    kept: String?
  ): String? {
    val isSent = (update as? JsonObject)?.members?.containsKey(name) == true
    if (!isSent) {
      return kept
    }
    return update.member(name).stringOrNull()
  }
}
