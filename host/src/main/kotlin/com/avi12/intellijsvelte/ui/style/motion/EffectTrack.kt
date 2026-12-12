package com.avi12.intellijsvelte.ui.style.motion

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.effects.BackgroundImage
import com.avi12.intellijsvelte.ui.style.effects.BackgroundLayer
import com.avi12.intellijsvelte.ui.style.effects.BackgroundSize
import com.avi12.intellijsvelte.ui.style.effects.Filter
import com.avi12.intellijsvelte.ui.style.effects.Point
import com.avi12.intellijsvelte.ui.style.effects.Transform

/**
 * What of a style moves that is not one number (see [Channel] for those): the keys a transition names it by, how to
 * read it from a style and from a keyframe's step.
 */
internal enum class EffectTrack(
  val keys: List<String>,
  val of: (Style) -> Pose,
  private val parse: (JsonValue) -> Pose
) {
  TRANSFORM(
    listOf(StyleKey.TRANSFORM, StyleKey.TRANSLATE, StyleKey.ROTATE, StyleKey.SCALE),
    { TransformPose(it.effects.transform.steps) },
    { TransformPose(Transform.parse(it).steps) }
  ),
  ORIGIN(
    listOf(StyleKey.TRANSFORM_ORIGIN),
    { OriginPose(it.effects.transform.origin) },
    { OriginPose(Transform.parse(it).origin) }
  ),
  FILTER(
    listOf(StyleKey.FILTER),
    { FilterPose(it.effects.filters) },
    { step -> FilterPose(step.member(StyleKey.FILTER).itemsOrEmpty().mapNotNull(Filter::of)) }
  ),
  BACKGROUND_IMAGE(
    listOf(StyleKey.BACKGROUND_IMAGE),
    { ImagePose(it.effects.backgrounds) },
    { ImagePose(BackgroundLayer.parse(it)) }
  ),
  BACKGROUND_POSITION(
    listOf(StyleKey.BACKGROUND_POSITION),
    { style -> PositionPose(style.effects.backgrounds.map { it.position }) },
    { step ->
      PositionPose(step.member(StyleKey.BACKGROUND_POSITION).itemsOrEmpty().map { Point.of(it, Point.TOP_LEFT) })
    }
  ),
  BACKGROUND_SIZE(
    listOf(StyleKey.BACKGROUND_SIZE),
    { style -> SizePose(style.effects.backgrounds.map { it.size }) },
    { step -> SizePose(step.member(StyleKey.BACKGROUND_SIZE).itemsOrEmpty().map(BackgroundSize::of)) }
  );

  companion object {
    /** What a keyframe's step moves. */
    fun posesOf(step: JsonValue): Map<EffectTrack, Pose> {
      val members = (step as? JsonObject)?.members ?: return emptyMap()
      return entries
        .filter { track -> track.keys.any(members::containsKey) }
        .associateWith { it.parse(step) }
    }
  }
}

/** The pictures of a keyframe's step, or of a style. */
internal data class ImagePose(
  val layers: List<BackgroundLayer>
) : Pose {
  // Pictures do not blend on the web either: the new ones come half way
  override fun blend(
    to: Pose,
    share: Double
  ): Pose = to.takeIf { share >= HALF_WAY } ?: this

  override fun applyTo(style: Style): Style {
    val images: List<BackgroundImage> = layers.map { it.image }
    val current = style.effects.backgrounds
    val next =
      images.mapIndexed { index, image ->
        current.getOrNull(index)?.copy(image = image) ?: layers[index]
      }
    return style.copy(effects = style.effects.copy(backgrounds = next))
  }
}
