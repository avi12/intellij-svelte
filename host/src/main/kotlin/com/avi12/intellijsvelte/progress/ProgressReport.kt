package com.avi12.intellijsvelte.progress

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field

/** Where a progress is shown: the values `ProgressLocation` of `src/protocol/areas/progress.ts` spells. */
internal enum class ProgressPlace(
  val wire: String
) {
  STATUS_BAR("statusBar"),
  MODAL("modal");

  companion object {
    fun from(wire: String?): ProgressPlace = entries.firstOrNull { it.wire == wire } ?: STATUS_BAR
  }
}

/** How far the work is (a share from 0 to 1, or unknown) and what it is doing; a part never reported stays null. */
internal data class ProgressReport(
  val fraction: Double? = null,
  val message: String? = null
) {
  /** What the progress shows after [change]: a part the change leaves out keeps what it had. */
  fun mergedWith(change: ProgressReport): ProgressReport =
    ProgressReport(fraction = change.fraction ?: fraction, message = change.message ?: message)

  companion object {
    /** A report from the wire; a value outside 0 to 1 is held to the nearest end rather than refused. */
    fun from(data: JsonValue): ProgressReport =
      ProgressReport(
        fraction = data.member(Field.VALUE).doubleOrNull()?.coerceIn(0.0, 1.0),
        message = data.member(Field.MESSAGE).stringOrNull()
      )
  }
}
