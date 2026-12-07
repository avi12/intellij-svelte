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
  val resourceStamp: String? = null,
  /** Changes when a class the element names is swapped in a new shape, so it is registered again. */
  val classStamp: String? = null
) {
  /** Two contributions are one registration when they say, and read, the same thing. */
  val key: String
    get() {
      val stamps = listOf(pointStamp, resourceStamp, classStamp).joinToString(" ") { it.orEmpty() }
      return "${kind.wireName} ${point.orEmpty()} $xml $stamps"
    }

  /** Whether the host can take back the jar's registration of it: an extension of a point that may change. */
  val isWithdrawable: Boolean get() = kind == ContributionKind.EXTENSION && point != null && isDynamic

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

/** A class swapped in a new shape: the name it now has, and when it got that shape. */
internal data class RenewedClass(
  val name: String,
  val stamp: Long
)

/**
 * The contribution as it names the classes [renewed] says were swapped, by their source names: an instance made
 * before the swap lacks what the constructor now sets, so the contribution counts as changed.
 */
internal fun Contribution.renewedBy(renewed: Map<String, RenewedClass>): Contribution {
  // An extension of a point of the plugin's own goes when the point does, so it follows the point's new class
  val named = renewed.filterKeys { source -> namePattern(source).containsMatchIn(xml + pointStamp.orEmpty()) }
  if (named.isEmpty()) {
    return this
  }
  val rewritten =
    named.entries.fold(xml) { text, (source, found) ->
      namePattern(source).replace(text) { found.name }
    }
  return copy(xml = rewritten, isStatic = false, classStamp = named.values.maxOf { it.stamp }.toString())
}

private fun namePattern(source: String): Regex = Regex("""(?<=["'>])${Regex.escape(source)}(?=["'<$])""")

/** What turns the registered contributions into the wanted ones. */
internal data class ContributionChange(
  /** Keys to dispose, the last registered first. */
  val disposed: List<String>,
  val registered: List<Contribution>,
  /** The jar's own registrations to take back, as the descriptor no longer says them. */
  val withdrawn: List<Contribution>,
  val notes: List<String>
)

internal fun readContributions(document: JsonValue): List<Contribution> =
  document.member(DevField.CONTRIBUTIONS).itemsOrEmpty().mapNotNull { item ->
    val kind = ContributionKind.of(item.member(DevField.KIND).stringOrNull()) ?: return@mapNotNull null
    val xml = item.member(DevField.XML).stringOrNull() ?: return@mapNotNull null
    Contribution(
      kind = kind,
      xml = xml,
      isStatic = item.member(DevField.IS_STATIC).booleanOrNull() ?: false,
      point = item.member(DevField.POINT).stringOrNull(),
      area = item.member(DevField.AREA).stringOrNull(),
      beanClass = item.member(DevField.BEAN_CLASS).stringOrNull(),
      topicClass = item.member(DevField.TOPIC_CLASS).stringOrNull(),
      topicField = item.member(DevField.TOPIC_FIELD).stringOrNull(),
      isOptional = item.member(DevField.IS_OPTIONAL).booleanOrNull() ?: false,
      isDynamic = item.member(DevField.IS_DYNAMIC).booleanOrNull() ?: true,
      pointStamp = item.member(DevField.POINT_STAMP).stringOrNull(),
      resourceStamp = item.member(DevField.RESOURCE_STAMP).stringOrNull()
    )
  }

/**
 * What to dispose, withdraw and register so the IDE holds what the descriptor now says. A static contribution is the
 * jar's as long as it is unchanged; changed or removed, the jar's registration is withdrawn, and a changed or new one
 * is registered by the host. A point that is not dynamic is said to need the next run.
 *
 * @param jarHeld The static contributions the jar still registers.
 */
internal fun planContributions(
  jarHeld: List<Contribution>,
  registered: List<String>,
  previous: List<Contribution>,
  wanted: List<Contribution>
): ContributionChange {
  val jarKeys = jarHeld.map { it.key }.toSet()
  val owned = wanted.filter { !it.isStatic || it.key !in jarKeys }
  val ownedKeys = owned.map { it.key }.toSet()
  val registeredKeys = registered.toSet()
  val added = owned.filter { it.key !in registeredKeys }
  val wantedKeys = wanted.map { it.key }.toSet()
  val gone = jarHeld.filter { it.key !in wantedKeys }
  val previousKeys = previous.map { it.key }.toSet()
  // Said once, by the apply that drops it
  val kept = gone.filter { !it.isWithdrawable && it.key in previousKeys }
  val notes =
    added.filter { it.isStatic && !it.isDynamic }.map {
      "${it.label}: registered now, but the IDE may read its point only as it starts, so it may show after the next dev run"
    } +
      kept.map { "${it.label}: the jar the IDE started with still registers it until the next dev run" }
  return ContributionChange(
    disposed = registered.filter { it !in ownedKeys }.reversed(),
    registered = added,
    withdrawn = gone.filter { it.isWithdrawable },
    notes = notes
  )
}

private const val FILE_INDEX_POINT = "com.intellij.fileBasedIndex"

/**
 * Whether the change adds or takes away one of the plugin's indexes: the IDE reads its list of indexes again only when
 * told to, so the apply tells it (`dev/internal`).
 */
internal val ContributionChange.isIndexChange: Boolean
  get() {
    // As a key begins (see [Contribution.key])
    val prefix = "${ContributionKind.EXTENSION.wireName} $FILE_INDEX_POINT "
    val isAdded = (registered + withdrawn).any { it.point == FILE_INDEX_POINT }
    return isAdded || disposed.any { it.startsWith(prefix) }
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
