package com.avi12.intellijsvelte.ui.style.box

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.effects.BackgroundLayer
import com.avi12.intellijsvelte.ui.style.effects.Filter

private const val ISOLATED = "isolate"
private const val VISIBLE = "visible"

// One shape is the middle of the border, two are its edges
private fun borderShapes(json: JsonValue): List<ShapeInBox> {
  val written = json.member(StyleKey.BORDER_SHAPE).itemsOrEmpty()
  val areas = listOf(BoxArea.HALF_BORDER).takeIf { written.size == 1 } ?: listOf(BoxArea.BORDER, BoxArea.PADDING)
  return written.zip(areas).mapNotNull { (shape, area) -> ShapeInBox.of(shape, area) }
}

private fun isCutting(overflow: String?) = overflow != null && overflow != VISIBLE

/**
 * What a stylesheet says of an element's box beyond its size: the line around it, its corners, what its background is
 * cut to, and how the whole is cut, masked and mixed with what is behind it.
 */
internal data class BoxPaint(
  val borders: Borders = Borders(),
  val corners: Corners = Corners(),
  val borderImage: NineSlice? = null,
  /** `border-shape`: the outline the border follows, or the two it fills the space between. */
  val borderShapes: List<ShapeInBox> = emptyList(),
  val colorClip: BoxArea = BoxArea.BORDER,
  /** `background-color: currentcolor`. */
  val isColorCurrent: Boolean = false,
  val clipPath: ShapeInBox? = null,
  /** The older `clip`, which cuts a positioned element alone. */
  val clip: ShapeInBox? = null,
  val masks: List<MaskLayer> = emptyList(),
  val maskBorder: NineSlice? = null,
  val blend: BlendMode = BlendMode.NORMAL,
  val isIsolated: Boolean = false,
  /** Whether what is in the element ends at its box, its corners included: any `overflow` but `visible`. */
  val isContentCut: Boolean = false,
  val backdrop: List<Filter> = emptyList(),
  val pictures: PictureLook = PictureLook(),
  val svg: SvgPaint = SvgPaint()
) {
  /** Whether the element is one picture that is cut or masked before it is put over what is behind it. */
  val isCut: Boolean
    get() = clipPath != null || clip != null || masks.isNotEmpty() || maskBorder != null

  /** Whether the element needs to know what is behind it. */
  val isMixed: Boolean
    get() = blend != BlendMode.NORMAL || backdrop.isNotEmpty()

  companion object {
    fun parse(json: JsonValue): BoxPaint =
      BoxPaint(
        borders = Borders.parse(json),
        corners = Corners.parse(json),
        borderImage = NineSlice.border(json),
        borderShapes = borderShapes(json),
        colorClip = BackgroundLayer.colorClip(json),
        isColorCurrent = BoxColor.of(json.member(StyleKey.BACKGROUND_COLOR)) == BoxColor.CURRENT,
        clipPath = ShapeInBox.of(json.member(StyleKey.CLIP_PATH)),
        clip = ShapeInBox.of(json.member(StyleKey.CLIP)),
        masks = MaskLayer.parse(json),
        maskBorder = NineSlice.mask(json),
        blend = BlendMode.of(json.member(StyleKey.MIX_BLEND_MODE).stringOrNull()),
        isIsolated = json.member(StyleKey.ISOLATION).stringOrNull() == ISOLATED,
        isContentCut =
          listOf(
            StyleKey.OVERFLOW_X,
            StyleKey.OVERFLOW_Y
          ).any { isCutting(json.member(it).stringOrNull()) },
        backdrop = json.member(StyleKey.BACKDROP_FILTER).itemsOrEmpty().mapNotNull(Filter::of),
        pictures = PictureLook.parse(json),
        svg = SvgPaint.parse(json)
      )
  }
}
