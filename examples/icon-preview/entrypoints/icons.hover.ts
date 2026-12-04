import { defineHover } from "intellij-svelte/entrypoints";

import { referenceAt, ReferenceKind } from "./shared/icons/references.ts";
import { pictureOf, referencesOf } from "./shared/service.ts";

const LARGE = {
  width: 160,
  height: 64
};
const HOLDER_PACKAGE = "com.intellij.icons";

function escapeHtml(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function dataUrl(image: { svg: string } | { png: string }) {
  return "svg" in image
    ? `data:image/svg+xml;base64,${Buffer.from(image.svg).toString("base64")}`
    : `data:image/png;base64,${image.png}`;
}

/** `AllIcons.Actions.Copy` as the class that holds it and the field: `com.intellij.icons.AllIcons$Actions` and `Copy`. */
function classPath(name: string) {
  const parts = name.split(".");
  return `${HOLDER_PACKAGE}.${parts.slice(0, -1).join("$")}#${parts.at(-1)}`;
}

export const hover = defineHover({
  filePatterns: ["*"],
  async run(position) {
    const reference = referenceAt({
      references: referencesOf(position),
      offset: position.offset
    });
    if (!reference) {
      return null;
    }

    const picture = await pictureOf({
      document: position,
      reference,
      box: LARGE
    });
    if (!picture) {
      return null;
    }

    const isIcon = reference.kind === ReferenceKind.ICON;
    const details = isIcon
      ? `<p>${escapeHtml(classPath(reference.value))}</p>`
      : `<p>${escapeHtml(picture.origin)}</p><p>${Math.round(picture.width)} x ${Math.round(picture.height)}</p>`;
    return {
      start: reference.start,
      end: reference.end,
      html: `<p><b>${escapeHtml(reference.value)}</b></p><p><img src="${dataUrl(picture.image)}" width="${Math.round(picture.width)}" height="${Math.round(picture.height)}"></p>${details}`
    };
  }
});
