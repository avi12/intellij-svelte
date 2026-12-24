package com.avi12.intellijsvelte.ui.style.motion.scroll

import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.motion.Members
import com.avi12.intellijsvelte.ui.style.motion.animation.Columns

private const val ALL = "all"

/** The timelines and the triggers an element gives a name, and the names it lets every element in it share. */
internal class NamedTimelines(
  private val style: Members
) {
  private val timelines: Map<String, TimelineSource> by lazy {
    val scrolls =
      named(StyleKey.SCROLL_TIMELINE_NAME) {
        TimelineSource.Scroll(ScrollerChoice.SELF, ScrollAxis.of(it.text(StyleKey.SCROLL_TIMELINE_AXIS)))
      }
    val views =
      named(StyleKey.VIEW_TIMELINE_NAME) {
        TimelineSource.View(
          ScrollAxis.of(it.text(StyleKey.VIEW_TIMELINE_AXIS)),
          ViewInset.of(it[StyleKey.VIEW_TIMELINE_INSET])
        )
      }
    // The scroll timeline wins where one name is given to both
    views + scrolls
  }
  private val triggers: Map<String, TimelineTrigger> by lazy { named(StyleKey.TIMELINE_TRIGGER_NAME, ::triggerOf) }
  private val shared = namesOf(StyleKey.TIMELINE_SCOPE)
  private val sharedTriggers = namesOf(StyleKey.TRIGGER_SCOPE)

  fun timeline(name: String): TimelineSource? = timelines[name]

  fun trigger(name: String): TimelineTrigger? = triggers[name]

  fun isSharing(name: String): Boolean = name in shared || ALL in shared

  fun isSharingTrigger(name: String): Boolean = name in sharedTriggers || ALL in sharedTriggers

  private fun namesOf(key: String): Set<String> =
    List(Columns.countOf(style, key)) { Columns(style, it).text(key) }.filterNotNull().toSet()

  private fun <T> named(
    key: String,
    read: (Columns) -> T
  ): Map<String, T> =
    List(Columns.countOf(style, key)) { Columns(style, it) }
      .mapNotNull { columns -> columns.text(key)?.let { it to read(columns) } }
      .toMap()

  private fun triggerOf(columns: Columns): TimelineTrigger {
    val activation =
      ScrollRange(
        RangePlace.of(columns[StyleKey.TIMELINE_TRIGGER_ACTIVATION_RANGE_START]),
        RangePlace.of(columns[StyleKey.TIMELINE_TRIGGER_ACTIVATION_RANGE_END])
      )
    val active =
      TimelineTrigger.activeRange(
        columns[StyleKey.TIMELINE_TRIGGER_ACTIVE_RANGE_START],
        columns[StyleKey.TIMELINE_TRIGGER_ACTIVE_RANGE_END],
        activation
      )
    return TimelineTrigger(TimelineSource.of(columns[StyleKey.TIMELINE_TRIGGER_SOURCE]), activation, active)
  }
}
