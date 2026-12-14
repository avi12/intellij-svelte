import { loadCursorFile } from "#src/css/previews/cursor/files/load.js";
import { cursorFilePath, cursorUrls } from "#src/css/previews/cursor/files/url.js";

const INLAY_SIZE = 16;

/**
 * A small picture before each `url()` of a `cursor` in a stylesheet, a `<style>` block or a `style=`: the cursor the
 * file holds. A url whose file is missing or unreadable gets none.
 *
 * @example
 *   export default defineInlayHints({
 *     filePatterns: ["*.svelte", "*.css"],
 *     run: ({ text, path }) => cursorInlays({ text, path })
 *   });
 * @param options.text - The whole file.
 * @param options.path - The file's absolute path.
 * @returns Inlays for `defineInlayHints`.
 */
export async function cursorInlays({ text, path }: { text: string; path: string }) {
  const inlays = await Promise.all(
    cursorUrls({
      text,
      path
    }).map(async url => {
      const target = cursorFilePath({
        url: url.path,
        from: path
      });
      const file = target === undefined ? undefined : await loadCursorFile(target);
      return file === undefined
        ? undefined
        : {
            offset: url.start,
            image: file.image,
            width: INLAY_SIZE,
            height: INLAY_SIZE,
            tooltip: url.path
          };
    })
  );
  return inlays.filter(inlay => inlay !== undefined);
}
