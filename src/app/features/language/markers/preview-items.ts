import { DEFAULT_PREVIEW_TYPE } from "#src/pipeline/kinds/language/insight/previews.js";
import type { EditorPreview, PreviewStyle } from "#src/pipeline/kinds/language/insight/previews.js";
import { imageSchema } from "#src/protocol/areas/language/document/image.js";
import { PreviewPlacement } from "#src/protocol/areas/language/insight/previews.js";
import type { WrittenPreviewItem } from "#src/protocol/areas/language/insight/previews.js";

/**
 * Turns a provider's previews into what the host draws: each type's style merged under the preview's own
 * `renderOptions`, a hover dropped when hovers are off, and a range outside the text dropped.
 *
 * @example
 * toPreviewItems({ previews: [{ range: { start: 0, end: 4 }, color: "#ff0000" }], types: new Map(), length: 10, hasHover: true });
 * // [{ start: 0, end: 4, placement: "before", color: "#ff0000" }]
 * @param options - The previews, the styles by type name, the length of the text and whether hovers are shown.
 * @returns The items of the host's `previews` answer.
 */
export function toPreviewItems({
  previews,
  types,
  length,
  hasHover
}: {
  previews: readonly EditorPreview[];
  types: ReadonlyMap<string, PreviewStyle>;
  length: number;
  hasHover: boolean;
}) {
  return previews.flatMap(preview => {
    const {
      range: { start, end }
    } = preview;
    const isInside = start >= 0 && start <= end && end <= length;
    if (!isInside) {
      return [];
    }

    const style = {
      ...types.get(preview.type ?? DEFAULT_PREVIEW_TYPE),
      ...preview.renderOptions
    };
    const item: WrittenPreviewItem = {
      start,
      end,
      placement: preview.placement ?? PreviewPlacement.BEFORE,
      ...(preview.image === undefined ? {} : { image: imageSchema.parse(preview.image) }),
      ...(preview.color === undefined ? {} : { color: preview.color }),
      ...(preview.text === undefined || preview.text === "" ? {} : { text: preview.text }),
      ...(preview.fontFamily === undefined ? {} : { fontFamily: preview.fontFamily }),
      ...(hasHover && preview.hover !== undefined && preview.hover !== "" ? { hover: preview.hover } : {}),
      ...(Object.keys(style).length === 0 ? {} : { style })
    };
    return [item];
  });
}
