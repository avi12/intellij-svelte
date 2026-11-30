package com.avi12.intellijsvelte.dev

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull

/** What a contribution of the descriptor is, by the names `src/pipeline/dev-descriptor.ts` writes. */
internal enum class ContributionKind(
  val wireName: String
) {
  EXTENSION("extension"),
  ACTION("action"),
  APPLICATION_LISTENER("applicationListener"),
  PROJECT_LISTENER("projectListener"),
  EXTENSION_POINT("extensionPoint");

  companion object {
    fun of(name: String?): ContributionKind? = entries.firstOrNull { it.wireName == name }
  }
}

/** One element of the descriptor that a development run's host registers itself. */
internal data class Contribution(
  val kind: ContributionKind,
  val xml: String,
  val isStatic: Boolean,
  val point: String? = null,
  val area: String? = null,
  val beanClass: String? = null,
  val topicClass: String? = null,
  val topicField: String? = null,
  val isOptional: Boolean = false,
  val isDynamic: Boolean = true,
  /** The element of the plugin's own point an extension is of, so an edit of the point registers it again. */
  val pointStamp: String? = null,
  /** Changes with the content of the resource files the element names; absent when it names none. */
  val resourceStamp: String? = null
) {
  /** Two contributions are one registration when they say, and read, the same thing. */
  val key: String get() = "${kind.wireName} ${point.orEmpty()} $xml ${pointStamp.orEmpty()} ${resourceStamp.orEmpty()}"

  /** How the console names it: the point or the kind, and the element's id when it has one. */
  val label: String
    get() {
      val id = ID.find(xml)?.groupValues?.get(1)
      return listOfNotNull(point ?: kind.wireName, id).joinToString(" ")
    }

  private companion object {
    val ID = Regex("""\bid="([^"]*)"""")
  }
}

/** What turns the registered contributions into the wanted ones. */
internal data class ContributionChange(
  /** Keys to dispose, the last registered first. */
  val disposed: List<String>,
  val registered: List<Contribution>,
  val notes: List<String>
)

internal fun readContributions(document: JsonValue): List<Contribution> =
  document.member("contributions").itemsOrEmpty().mapNotNull { item ->
    val kind = ContributionKind.of(item.member("kind").stringOrNull()) ?: return@mapNotNull null
    val xml = item.member("xml").stringOrNull() ?: return@mapNotNull null
    Contribution(
      kind = kind,
      xml = xml,
      isStatic = item.member("isStatic").booleanOrNull() ?: false,
      point = item.member("point").stringOrNull(),
      area = item.member("area").stringOrNull(),
      beanClass = item.member("beanClass").stringOrNull(),
      topicClass = item.member("topicClass").stringOrNull(),
      topicField = item.member("topicField").stringOrNull(),
      isOptional = item.member("isOptional").booleanOrNull() ?: false,
      isDynamic = item.member("isDynamic").booleanOrNull() ?: true,
      pointStamp = item.member("pointStamp").stringOrNull(),
      resourceStamp = item.member("resourceStamp").stringOrNull()
    )
  }

/**
 * What to dispose and register so the host holds what the descriptor now says. A static contribution is the jar's
 * as long as it is unchanged; changed or new, the host registers it, and says so when its point is not dynamic.
 */
internal fun planContributions(
  atStart: Set<String>,
  registered: List<String>,
  previous: List<Contribution>,
  wanted: List<Contribution>
): ContributionChange {
  val owned = wanted.filter { !it.isStatic || it.key !in atStart }
  val ownedKeys = owned.map { it.key }.toSet()
  val registeredKeys = registered.toSet()
  val added = owned.filter { it.key !in registeredKeys }
  val wantedKeys = wanted.map { it.key }.toSet()
  val dropped = previous.filter { it.isStatic && it.key in atStart && it.key !in wantedKeys }
  val notes =
    added.filter { it.isStatic && !it.isDynamic }.map {
      "${it.label}: registered now, but the IDE may read its point only as it starts, so it may show after the next dev run"
    } +
      dropped.map { "${it.label}: the jar the IDE started with still registers it until the next dev run" }
  return ContributionChange(
    disposed = registered.filter { it !in ownedKeys }.reversed(),
    registered = added,
    notes = notes
  )
}

/** One rule of an extension's `order`, in the forms the platform's public API can state. */
internal sealed interface OrderRule {
  data object First : OrderRule

  data object Last : OrderRule

  data class Before(
    val id: String
  ) : OrderRule

  data class After(
    val id: String
  ) : OrderRule
}

private val ORDER_SPACE = Regex("""\s+""")

/** The first rule of an `order` attribute (`first`, `last`, `before <id>`, `after <id>`); null for any other text. */
internal fun orderRuleOf(order: String): OrderRule? {
  val words = order.substringBefore(',').trim().split(ORDER_SPACE, limit = 2)
  val keyword = words.first().lowercase()
  val id = words.getOrNull(1)?.trim()?.takeIf { it.isNotEmpty() }
  return when (keyword) {
    "first" -> OrderRule.First
    "last" -> OrderRule.Last
    "before" -> id?.let(OrderRule::Before)
    "after" -> id?.let(OrderRule::After)
    else -> null
  }
}
