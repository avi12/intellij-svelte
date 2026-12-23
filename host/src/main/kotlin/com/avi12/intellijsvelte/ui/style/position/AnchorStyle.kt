package com.avi12.intellijsvelte.ui.style.position

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.ui.style.StyleKey

/** What an element is called for others to be placed by it, and which of those names stay inside it. */
internal data class AnchorNames(
  val names: List<String> = emptyList(),
  val scoped: List<String> = emptyList(),
  /** `anchor-scope: all`. */
  val isScopingAll: Boolean = false
) {
  val isEmpty: Boolean
    get() = names.isEmpty() && scoped.isEmpty() && !isScopingAll

  fun scopes(name: String): Boolean = isScopingAll || name in scoped

  companion object {
    fun parse(json: JsonValue): AnchorNames {
      val scope = json.member(StyleKey.ANCHOR_SCOPE)
      return AnchorNames(
        names = json.member(StyleKey.ANCHOR_NAME).stringsOrEmpty(),
        scoped = scope.stringsOrEmpty(),
        isScopingAll = scope.stringOrNull() == "all"
      )
    }
  }
}

/** The element a positioned one is placed by when it names none. */
internal sealed interface DefaultAnchor {
  data object None : DefaultAnchor

  /** The element it belongs to: the panel a `::before` is in, the element a popup hangs from. */
  data object Implicit : DefaultAnchor

  data class Named(
    val name: String
  ) : DefaultAnchor
}

/** Sides of a positioned element a fallback swaps. */
internal enum class Flip(
  val wireName: String
) {
  ACROSS("x"),
  DOWN("y"),

  /** The two axes change places: what was at the top is at the left. */
  AXES("start")
}

/** One way to place an element that does not fit as it is: its whole style changed by a rule or an area, then flipped. */
internal data class Fallback(
  val style: JsonValue,
  val flips: List<Flip> = emptyList()
)

/** When a positioned element hides. */
internal data class PositionVisibility(
  val isHiddenWithoutAnchor: Boolean = false,
  /** Said by no one, an element hides with its anchor. */
  val isHiddenWithAnchor: Boolean = true,
  val isHiddenWhenOverflowing: Boolean = false
) {
  companion object {
    fun parse(json: JsonValue): PositionVisibility {
      val words = json.member(StyleKey.POSITION_VISIBILITY).stringsOrEmpty()
      if (words.isEmpty()) {
        return PositionVisibility()
      }
      return PositionVisibility("anchor-valid" in words, "anchor-visible" in words, "no-overflow" in words)
    }
  }
}

/** How a positioned element is placed by another one. */
internal data class AnchorStyle(
  val anchor: DefaultAnchor = DefaultAnchor.None,
  val area: PositionArea? = null,
  val fallbacks: List<Fallback> = emptyList(),
  /** Whether the ways with the most width, or the most height, go first. */
  val order: FallbackOrder = FallbackOrder.AS_WRITTEN,
  val visibility: PositionVisibility = PositionVisibility()
) {
  companion object {
    fun parse(json: JsonValue): AnchorStyle {
      val isRightToLeft = json.member(StyleKey.DIRECTION).stringOrNull() == "rtl"
      val area = PositionArea.parse(json.member(StyleKey.POSITION_AREA), isRightToLeft)
      val anchor = json.member(StyleKey.POSITION_ANCHOR).stringOrNull()
      return AnchorStyle(
        anchor =
          when (anchor) {
            null -> DefaultAnchor.Implicit.takeIf { area != null } ?: DefaultAnchor.None
            "none" -> DefaultAnchor.None
            "auto" -> DefaultAnchor.Implicit
            else -> DefaultAnchor.Named(anchor)
          },
        area = area,
        fallbacks = json.member(StyleKey.POSITION_TRY).itemsOrEmpty().map { fallback(json, it) },
        order = FallbackOrder.parse(json.member(StyleKey.POSITION_TRY_ORDER).stringOrNull()),
        visibility = PositionVisibility.parse(json)
      )
    }

    // The element's own style with what the fallback sets laid over it; the fallback has no fallbacks of its own
    private fun fallback(
      own: JsonValue,
      entry: JsonValue
    ): Fallback {
      val members = LinkedHashMap((own as? JsonObject)?.members.orEmpty())
      members -= StyleKey.POSITION_TRY
      (entry.member("style") as? JsonObject)?.members?.forEach { (key, value) -> members[key] = value }
      entry.member("area").takeIf { it != JsonNull }?.let { members[StyleKey.POSITION_AREA] = it }
      val flips = entry.member("flips").stringsOrEmpty()
      return Fallback(
        JsonObject(members),
        flips.mapNotNull { name ->
          Flip.entries.firstOrNull { it.wireName == name }
        }
      )
    }
  }
}

internal enum class FallbackOrder {
  AS_WRITTEN,
  MOST_WIDTH,
  MOST_HEIGHT;

  companion object {
    fun parse(name: String?): FallbackOrder =
      when (name) {
        "width" -> MOST_WIDTH
        "height" -> MOST_HEIGHT
        else -> AS_WRITTEN
      }
  }
}
