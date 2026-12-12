import assert from "node:assert/strict";
import { test } from "node:test";

import { popupHtmlSchema, toGutterPopup } from "./popup-html.ts";

const PIXEL = "iVBORw0KGgo=";

test("each picture of a popup becomes an icon the host draws, and a web address stays", () => {
  assert.deepEqual(
    toGutterPopup(
      `<b>Done</b> <img src="AllIcons.General.InspectionsOK" width="16"> <img src='data:image/png;base64,${PIXEL}'> <img src="https://example.com/a.png">`
    ),
    {
      html: '<b>Done</b> <icon src="0"> <icon src="1"> <img src="https://example.com/a.png">',
      images: ["AllIcons.General.InspectionsOK", { png: PIXEL }]
    }
  );
  assert.deepEqual(toGutterPopup("<i>plain</i>"), {
    html: "<i>plain</i>",
    images: []
  });
});

test("a popup picture that cannot be read names the sources that can", () => {
  const parsed = popupHtmlSchema.safeParse('<img src="notes.txt">');
  assert.equal(parsed.success, false);
  assert.match(parsed.error?.message ?? "", /AllIcons/u);
});
