package com.avi12.intellijsvelte.dialogs

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.intellij.openapi.application.EDT
import com.intellij.openapi.project.Project
import com.intellij.openapi.ui.popup.JBPopupFactory
import com.intellij.openapi.ui.popup.JBPopupListener
import com.intellij.openapi.ui.popup.LightweightWindowEvent
import com.intellij.ui.ColoredListCellRenderer
import com.intellij.ui.SimpleTextAttributes
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import javax.swing.JList
import javax.swing.ListSelectionModel

/** One row of a quick pick, with its index in the app's list. */
internal data class PickRow(
  val index: Int,
  val label: String,
  val description: String?,
  val detail: String?,
  val isPicked: Boolean
)

/** What `showQuickPick` asks for. */
internal data class QuickPick(
  val title: String?,
  val placeholder: String?,
  val rows: List<PickRow>,
  val canPickMany: Boolean,
  val canMatchDescription: Boolean,
  val canMatchDetail: Boolean
) {
  /** The text the filter matches for a row. */
  fun filterTextOf(row: PickRow): String =
    listOfNotNull(
      row.label,
      row.description.takeIf { canMatchDescription },
      row.detail.takeIf { canMatchDetail }
    ).joinToString(" ")

  companion object {
    fun from(data: JsonValue): QuickPick {
      val rows =
        data.member(Field.ITEMS).itemsOrEmpty().mapIndexed { index, item ->
          PickRow(
            index,
            item.requireString(Field.LABEL),
            item.member(Field.DESCRIPTION).stringOrNull(),
            item.member(Field.DETAIL).stringOrNull(),
            item.member(Field.IS_PICKED).booleanOrNull() == true
          )
        }
      return QuickPick(
        title = data.member(Field.TITLE).stringOrNull(),
        placeholder = data.member(Field.PLACEHOLDER).stringOrNull(),
        rows = rows,
        canPickMany = data.member(Field.CAN_PICK_MANY).booleanOrNull() == true,
        canMatchDescription = data.member(Field.CAN_MATCH_DESCRIPTION).booleanOrNull() == true,
        canMatchDetail = data.member(Field.CAN_MATCH_DETAIL).booleanOrNull() == true
      )
    }
  }
}

/** A popup list filtered as the user types; answers the indices chosen, or null when it closed without a choice. */
internal suspend fun showQuickPick(
  project: Project,
  pick: QuickPick
): JsonValue {
  val chosen = CompletableDeferred<List<Int>?>()
  withContext(Dispatchers.EDT) {
    val selectionMode =
      when {
        pick.canPickMany -> ListSelectionModel.MULTIPLE_INTERVAL_SELECTION
        else -> ListSelectionModel.SINGLE_SELECTION
      }
    val builder =
      JBPopupFactory
        .getInstance()
        .createPopupChooserBuilder(pick.rows)
        .setSelectionMode(selectionMode)
        .setNamerForFiltering(pick::filterTextOf)
        .setRenderer(PickRenderer())
        .setItemsChosenCallback { rows -> chosen.complete(rows.map { it.index }) }
        .addListener(
          object : JBPopupListener {
            override fun onClosed(event: LightweightWindowEvent) {
              chosen.complete(null)
            }
          }
        )
    pick.title?.let(builder::setTitle)
    pick.placeholder?.let(builder::setAdText)
    pick.rows.filter { it.isPicked }.let { picked ->
      if (picked.isNotEmpty()) {
        builder.setSelectedValue(picked.first(), true)
      }
    }
    builder.createPopup().showCenteredInCurrentWindow(project)
  }
  val indices = chosen.await() ?: return JsonNull
  return JsonArray(indices.map { it.toJson() })
}

private class PickRenderer : ColoredListCellRenderer<PickRow>() {
  override fun customizeCellRenderer(
    list: JList<out PickRow>,
    value: PickRow,
    index: Int,
    selected: Boolean,
    hasFocus: Boolean
  ) {
    append(value.label)
    value.description?.let { append("  $it", SimpleTextAttributes.GRAYED_ATTRIBUTES) }
    value.detail?.let { append("  $it", SimpleTextAttributes.GRAYED_SMALL_ATTRIBUTES) }
  }
}
