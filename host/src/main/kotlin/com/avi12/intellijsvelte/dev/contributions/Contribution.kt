package com.avi12.intellijsvelte.dev.contributions

/** What a contribution of the descriptor is, by the names `tooling/crates/toolchain/src/descriptor/split.rs` writes. */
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
  val classStamp: String? = null,
  /** Set for an element of `java/plugin.xml`: changes with the code, which a loader of its own holds. */
  val userStamp: String? = null
) {
  /** Two contributions are one registration when they say, and read, the same thing. */
  val key: String
    get() {
      val stamps = listOf(pointStamp, resourceStamp, classStamp, userStamp).joinToString(" ") { it.orEmpty() }
      return "${kind.wireName} ${point.orEmpty()} $xml $stamps"
    }

  /** Whether the host can take back the jar's registration of it: a point, or an extension of a point that may change. */
  val isWithdrawable: Boolean
    get() {
      val isChangingExtension = kind == ContributionKind.EXTENSION && point != null && isDynamic
      return isChangingExtension || kind == ContributionKind.EXTENSION_POINT
    }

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
