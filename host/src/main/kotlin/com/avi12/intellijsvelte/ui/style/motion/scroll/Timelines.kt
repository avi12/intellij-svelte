package com.avi12.intellijsvelte.ui.style.motion.scroll

/** The scrollers around an element, as the timelines of its animations read them. */
internal interface Timelines {
  /** How far the scroller of [source] is, or null when there is none, or nothing to scroll. */
  fun geometryOf(source: TimelineSource): ScrollGeometry?

  /** Whether the trigger of that name is on, [isAlreadyOn] being whether it was; null when nothing gives the name. */
  fun isTriggerOn(
    name: String,
    isAlreadyOn: Boolean
  ): Boolean?

  /** No scroller at all: every scroll timeline is still. */
  object None : Timelines {
    override fun geometryOf(source: TimelineSource): ScrollGeometry? = null

    override fun isTriggerOn(
      name: String,
      isAlreadyOn: Boolean
    ): Boolean? = null
  }
}
