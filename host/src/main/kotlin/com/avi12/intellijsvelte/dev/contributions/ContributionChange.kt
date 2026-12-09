package com.avi12.intellijsvelte.dev.contributions

import com.avi12.intellijsvelte.dev.exchange.DevField
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull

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
      resourceStamp = item.member(DevField.RESOURCE_STAMP).stringOrNull(),
      userStamp = item.member(DevField.USER_STAMP).stringOrNull()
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

internal const val FILE_INDEX_POINT = "com.intellij.fileBasedIndex"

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
