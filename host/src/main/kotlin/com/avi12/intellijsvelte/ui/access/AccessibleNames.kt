package com.avi12.intellijsvelte.ui.access

import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.style.SpeakAs

/** How loudly a screen reader says a change of a component's text: `live="polite"` waits its turn, `"assertive"` does not. */
internal enum class LiveMode(
  val wireName: String
) {
  POLITE("polite"),
  ASSERTIVE("assertive");

  companion object {
    fun fromWire(name: String?) = entries.firstOrNull { it.wireName == name }
  }
}

/** Everything a component says about itself in words; the accessible name and description are read from these. */
internal data class AccessibleSources(
  val label: String? = null,
  val description: String? = null,
  val tooltip: String? = null,
  val text: String? = null,
  val placeholder: String? = null,
  val iconName: String? = null,
  /** What the alternative texts of generated content say before and after the text. */
  val generated: Pair<String?, String?> = null to null,
  /** What the alternative text of a picture says that stands in the place of the text. */
  val replacement: String? = null,
  val live: LiveMode? = null,
  /** `speak-as`: how the name is said. */
  val speakAs: Set<SpeakAs> = emptySet()
) {
  /** These with one attribute the app set (or removed, when [value] is null); the attributes that say nothing in words change nothing. */
  fun with(
    attribute: String,
    value: String?
  ) = when (attribute) {
    Attribute.LABEL -> copy(label = value)
    Attribute.DESCRIPTION -> copy(description = value)
    Attribute.TOOLTIP -> copy(tooltip = value)
    Attribute.TEXT -> copy(text = value)
    Attribute.PLACEHOLDER -> copy(placeholder = value)
    Attribute.ICON -> copy(iconName = value)
    Attribute.LIVE -> copy(live = LiveMode.fromWire(value))
    else -> this
  }
}

/** The accessible name and description of a component, by one precedence that `API.md` documents. */
internal object AccessibleNames {
  private val camelBoundary = Regex("(?<=[a-z0-9])(?=[A-Z])")

  /** The `label`, else the visible text, else the tooltip, else the placeholder, else the icon's name in words. */
  fun name(sources: AccessibleSources) =
    listOf(sources.label, visible(sources), sources.tooltip, sources.placeholder, iconWords(sources.iconName))
      .firstNotNullOfOrNull(::spoken)
      ?.let { Spoken.of(it, sources.speakAs) }

  private fun visible(sources: AccessibleSources): String? {
    val (before, after) = sources.generated
    return listOfNotNull(before, sources.replacement ?: sources.text, after).mapNotNull(::spoken).joinToString(" ")
  }

  /** The `description`, else the tooltip when it says more than the name does. */
  fun description(sources: AccessibleSources): String? {
    spoken(sources.description)?.let { return it }
    val tip = spoken(sources.tooltip)
    return tip?.takeIf { it != name(sources) }
  }

  /** `AllIcons.Vcs.History` as "History", `AllIcons.CodeWithMe.CwmMicOn` as "Cwm mic on". */
  fun iconWords(iconName: String?): String? {
    val last = spoken(iconName?.substringAfterLast('.')) ?: return null
    return last.split(camelBoundary).joinToString(" ") { it.lowercase() }.replaceFirstChar { it.uppercase() }
  }

  /** Whether a change of the sources is news to a screen reader: it was live already, and now says something else. */
  fun shouldAnnounce(
    before: AccessibleSources,
    after: AccessibleSources
  ): Boolean {
    val isLiveBefore = before.live != null
    val current = name(after)
    return isLiveBefore && after.live != null && current != null && name(before) != current
  }

  private fun spoken(text: String?) = text?.trim()?.takeIf { it.isNotEmpty() }
}
