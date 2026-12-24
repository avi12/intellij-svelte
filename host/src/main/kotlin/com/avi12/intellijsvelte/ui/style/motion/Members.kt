package com.avi12.intellijsvelte.ui.style.motion

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.StyleKey

private const val SHARE_SUFFIX = "Percent"
private const val PERCENT = "%"

/** The key of a part of a component (`::before`), which moves on its own: `parts.before.color`. */
internal object PartKey {
  private const val PREFIX = "${StyleKey.PARTS}."

  fun join(
    part: String,
    key: String
  ): String = "$PREFIX$part.$key"

  /** The part a key is of, null for the element itself, and the key without it. */
  fun split(key: String): Pair<String?, String> {
    val inPart = key.removePrefix(PREFIX)
    val isOfPart = inPart != key
    return if (isOfPart) {
      inPart.substringBefore('.') to inPart.substringAfter('.')
    } else {
      null to key
    }
  }

  /** The key that stands for every one beside [key]: of the element, or of the same part. */
  fun allBeside(key: String): String {
    val part = split(key).first ?: return ALL_KEYS
    return join(part, ALL_KEYS)
  }
}

/** The key of a line that moves every key. */
private const val ALL_KEYS = "all"

/**
 * A style as the `style` attribute carries it, a value for each style key; a key that is not there reads as
 * [JsonNull]. A size and the share it may be in its place are one key here, so a width moves from px to a percentage.
 */
internal data class Members(
  private val values: Map<String, JsonValue> = emptyMap()
) {
  val keys: Set<String>
    get() = values.keys

  operator fun get(key: String): JsonValue = values[key] ?: JsonNull

  /** These with [others] over them; a null value takes its key out. */
  fun with(others: Map<String, JsonValue>): Members =
    if (others.isEmpty()) {
      this
    } else {
      Members((values + others).filterValues { it != JsonNull })
    }

  fun toMap(): Map<String, JsonValue> = values

  fun toStyle(): Style = Style.parse(toJson())

  // A share goes back to the key the style reads it from, and what is of a part into that part
  private fun toJson(): JsonObject {
    val whole = LinkedHashMap<String, JsonValue>()
    val parts = LinkedHashMap<String, LinkedHashMap<String, JsonValue>>()
    for ((key, value) in values) {
      val (part, own) = PartKey.split(key)
      val target = part?.let { parts.getOrPut(it) { LinkedHashMap() } } ?: whole
      val (written, share) = shareOf(own, value) ?: (own to value)
      target[written] = share
    }
    if (parts.isNotEmpty()) {
      whole[StyleKey.PARTS] = JsonObject(parts.mapValues { JsonObject(it.value) })
    }
    return JsonObject(whole)
  }

  private fun shareOf(
    key: String,
    value: JsonValue
  ): Pair<String, JsonValue>? {
    val share = (value as? JsonString)?.value?.takeIf { key in sized && it.endsWith(PERCENT) } ?: return null
    return "$key$SHARE_SUFFIX" to JsonNumber(share.removeSuffix(PERCENT).toDoubleOrNull() ?: return null)
  }

  companion object {
    private val sized =
      setOf(StyleKey.WIDTH_PERCENT, StyleKey.MIN_WIDTH_PERCENT, StyleKey.MAX_WIDTH_PERCENT)
        .map { it.removeSuffix(SHARE_SUFFIX) }
        .toSet()
    private val ofMotion =
      setOf(
        StyleKey.TRANSITIONS,
        StyleKey.TRANSITION_PATHS,
        StyleKey.KEYFRAMES,
        StyleKey.STARTING_STYLE,
        StyleKey.INTERPOLATE_SIZE,
        StyleKey.OKLAB_COLORS,
        StyleKey.TIMELINE_SCOPE,
        StyleKey.TRIGGER_SCOPE
      )
    private val ofMotionGroup = Regex("(animation|scrollTimeline|viewTimeline|timelineTrigger)[A-Z].*")

    fun of(json: JsonValue): Members {
      val members = (json as? JsonObject)?.members ?: return Members()
      val parts = (members[StyleKey.PARTS] as? JsonObject)?.members.orEmpty()
      val own = withoutShares(members - StyleKey.PARTS)
      return Members(parts.entries.fold(own) { all, (part, style) -> all + ofPart(part, style) })
    }

    private fun ofPart(
      part: String,
      style: JsonValue
    ): Map<String, JsonValue> =
      withoutShares((style as? JsonObject)?.members.orEmpty()).mapKeys { PartKey.join(part, it.key) }

    private fun withoutShares(members: Map<String, JsonValue>): Map<String, JsonValue> {
      val shares = sized.filter { "$it$SHARE_SUFFIX" in members }
      if (shares.isEmpty()) {
        return members
      }
      val written =
        shares.associateWith { key ->
          members["$key$SHARE_SUFFIX"]?.doubleOrNull()?.let { JsonString("$it$PERCENT") } ?: members[key] ?: JsonNull
        }
      return members - shares.map { "$it$SHARE_SUFFIX" }.toSet() + written
    }

    /** Whether a key says how the style moves, and is no value that does. */
    fun isOfMotion(key: String): Boolean = PartKey.split(key).second.let { it in ofMotion || ofMotionGroup.matches(it) }
  }
}
