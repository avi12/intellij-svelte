import { defineInlayHints } from "intellij-svelte/entrypoints";
import { ProviderKind } from "intellij-svelte/enums";
import { refreshProviders } from "intellij-svelte/ide";

import { inlayOffset } from "./shared/icons/references.ts";
import { pictureOf, referencesOf } from "./shared/service.ts";

const HEIGHT = 16;
const BOX = {
  width: 48,
  height: HEIGHT
};
// How long one answer waits for a picture that has to be fetched; a slower one arrives by `refreshProviders`
const BUDGET_MS = 250;
const MAX_PER_FILE = 80;
const MAX_TEXT_LENGTH = 1_000_000;
const TIMED_OUT = Symbol("timed out");

function wait(milliseconds: number) {
  return new Promise<typeof TIMED_OUT>(resolve => {
    setTimeout(() => resolve(TIMED_OUT), milliseconds);
  });
}

export default defineInlayHints({
  // Every file: an icon name or an image path is as likely in a note as in code
  filePatterns: ["*"],
  async run(document) {
    if (document.text.length > MAX_TEXT_LENGTH) {
      return [];
    }

    const found = await Promise.all(
      referencesOf(document)
        .slice(0, MAX_PER_FILE)
        .map(async reference => {
          const loading = pictureOf({
            document,
            reference,
            box: BOX
          });
          const picture = await Promise.race([loading, wait(BUDGET_MS)]);
          if (picture === TIMED_OUT) {
            void loading.then(late => late && refreshProviders(ProviderKind.INLAYS));
            return null;
          }

          if (picture === null) {
            return null;
          }

          const isLocalFile = !/^https?:/iu.test(picture.origin) && picture.origin.includes("/");
          return {
            offset: inlayOffset({
              text: document.text,
              reference
            }),
            image: picture.image,
            width: picture.width,
            height: picture.height,
            tooltip: picture.origin,
            ...(isLocalFile && {
              onClickOpen: {
                path: picture.origin
              }
            })
          };
        })
    );
    return found.filter(inlay => inlay !== null);
  }
});
