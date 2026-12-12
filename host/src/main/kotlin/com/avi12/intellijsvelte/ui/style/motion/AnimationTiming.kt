package com.avi12.intellijsvelte.ui.style.motion

import com.avi12.intellijsvelte.ui.style.Style

/** `animation-direction`: which way each run goes through the keyframes. */
internal enum class PlayDirection(
  val wireName: String
) {
  NORMAL("normal"),
  REVERSE("reverse"),
  ALTERNATE("alternate"),
  ALTERNATE_REVERSE("alternate-reverse")
}

/** `animation-fill-mode`: whether the first and the last keyframe hold outside the run. */
internal enum class FillMode(
  val wireName: String
) {
  NONE("none"),
  FORWARDS("forwards"),
  BACKWARDS("backwards"),
  BOTH("both");

  val shouldHoldStart: Boolean
    get() = this == BACKWARDS || this == BOTH

  val shouldHoldEnd: Boolean
    get() = this == FORWARDS || this == BOTH
}

/** One step of a `@keyframes` rule: [offset] percent through a run, and the values it sets. */
internal data class Keyframe(
  val offset: Double,
  val values: Map<Channel, Int>,
  val poses: Map<EffectTrack, Pose> = emptyMap()
)

/** What an animation shows, and whether it is over. */
internal data class AnimationSample(
  val style: Style,
  val isFinished: Boolean
)
