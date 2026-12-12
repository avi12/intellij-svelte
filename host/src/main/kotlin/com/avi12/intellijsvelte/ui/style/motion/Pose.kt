package com.avi12.intellijsvelte.ui.style.motion

import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.effects.BackgroundSize
import com.avi12.intellijsvelte.ui.style.effects.Filter
import com.avi12.intellijsvelte.ui.style.effects.Point
import com.avi12.intellijsvelte.ui.style.effects.TransformStep

internal const val HALF_WAY = 0.5

/** Where one [EffectTrack] is at a moment. */
internal sealed interface Pose {
  /** This pose, [share] of the way (0 to 1; a curve may overshoot) to [to]. */
  fun blend(
    to: Pose,
    share: Double
  ): Pose

  /** [style] showing this pose. */
  fun applyTo(style: Style): Style
}

internal data class TransformPose(
  val steps: List<TransformStep>
) : Pose {
  override fun blend(
    to: Pose,
    share: Double
  ): Pose {
    if (to !is TransformPose) {
      return to
    }
    val mixed = Interpolation.steps(steps, to.steps, share)
    return mixed?.let(::TransformPose) ?: to.takeIf { share >= HALF_WAY } ?: this
  }

  override fun applyTo(style: Style): Style =
    style.copy(effects = style.effects.copy(transform = style.effects.transform.copy(steps = steps)))
}

internal data class OriginPose(
  val origin: Point
) : Pose {
  override fun blend(
    to: Pose,
    share: Double
  ): Pose {
    if (to !is OriginPose) {
      return to
    }
    return OriginPose(Interpolation.point(origin, to.origin, share))
  }

  override fun applyTo(style: Style): Style =
    style.copy(effects = style.effects.copy(transform = style.effects.transform.copy(origin = origin)))
}

internal data class FilterPose(
  val filters: List<Filter>
) : Pose {
  override fun blend(
    to: Pose,
    share: Double
  ): Pose {
    if (to !is FilterPose) {
      return to
    }
    val mixed = FilterInterpolation.filters(filters, to.filters, share)
    return mixed?.let(::FilterPose) ?: to.takeIf { share >= HALF_WAY } ?: this
  }

  override fun applyTo(style: Style): Style = style.copy(effects = style.effects.copy(filters = filters))
}

/** `background-position`, one per layer; a shorter list repeats. */
internal data class PositionPose(
  val positions: List<Point>
) : Pose {
  override fun blend(
    to: Pose,
    share: Double
  ): Pose {
    if (to !is PositionPose) {
      return to
    }
    val count = maxOf(positions.size, to.positions.size)
    val isPositionsToPositions = positions.isEmpty() || to.positions.isEmpty()
    if (isPositionsToPositions) {
      return to
    }
    return PositionPose(
      List(count) { Interpolation.point(positions[it % positions.size], to.positions[it % to.positions.size], share) }
    )
  }

  override fun applyTo(style: Style): Style {
    if (positions.isEmpty()) {
      return style
    }
    val layers =
      style.effects.backgrounds.mapIndexed { index, layer ->
        layer.copy(position = positions[index % positions.size])
      }
    return style.copy(effects = style.effects.copy(backgrounds = layers))
  }
}

/** `background-size`, one per layer; a shorter list repeats. */
internal data class SizePose(
  val sizes: List<BackgroundSize>
) : Pose {
  override fun blend(
    to: Pose,
    share: Double
  ): Pose {
    if (to !is SizePose) {
      return to
    }
    val isSizesToSizes = sizes.isEmpty() || to.sizes.isEmpty()
    if (isSizesToSizes) {
      return to
    }
    val count = maxOf(sizes.size, to.sizes.size)
    return SizePose(List(count) { Interpolation.size(sizes[it % sizes.size], to.sizes[it % to.sizes.size], share) })
  }

  override fun applyTo(style: Style): Style {
    if (sizes.isEmpty()) {
      return style
    }
    val layers = style.effects.backgrounds.mapIndexed { index, layer -> layer.copy(size = sizes[index % sizes.size]) }
    return style.copy(effects = style.effects.copy(backgrounds = layers))
  }
}
