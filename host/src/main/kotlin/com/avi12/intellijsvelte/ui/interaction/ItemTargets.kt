package com.avi12.intellijsvelte.ui.interaction

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import java.awt.Point
import java.awt.Rectangle

/** A row of a list or table (by [index]) or a node of a tree (by [id]), and where it is on the control. */
internal data class ItemHit(
  val index: Int? = null,
  val id: String? = null,
  val bounds: Rectangle? = null
)

/** What is selected in a list, tree or table. */
internal data class ItemsSelected(
  val indices: List<Int> = emptyList(),
  val ids: List<String> = emptyList()
) {
  fun members(): Map<String, JsonValue> =
    mapOf(
      Field.SELECTED_INDICES to JsonArray(indices.map { it.toJson() }),
      Field.SELECTED_IDS to JsonArray(ids.map { it.toJson() })
    )
}

/** A widget that shows items the pointer can be on: its context menu and drops say which. */
internal interface ItemTargets {
  fun itemAt(point: Point): ItemHit

  fun selectedItems(): ItemsSelected

  /** Selects the item under [point] alone unless it is already selected, as the IDE does before a menu. */
  fun selectForMenu(point: Point)
}

/** The members `x`, `y`, `index` and `id` of the item under [point]. */
internal fun targetMembers(
  point: Point,
  hit: ItemHit
): Map<String, JsonValue> =
  mapOf(
    Field.POINT_X to point.x.toJson(),
    Field.POINT_Y to point.y.toJson(),
    Field.INDEX to (hit.index?.toJson() ?: JsonNull),
    Field.ID to hit.id.toJson()
  )
