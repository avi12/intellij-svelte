import { routeGutterClick } from "#src/ide/editor/gutter/gutter-clicks.js";

/**
 * Clicks what a gutter provider drew, as the user would: a line marker, one of its menu entries or a line of a
 * gutter text column, by the `clickId` `runProvider` answered with. Its `onClick` runs with the file, line and
 * offset given; one that throws is reported, as in the IDE.
 *
 * @example
 * const [marker] = await runProvider({ kind: "markers", provider: markers, document: { text: "# Title" } });
 * await clickGutter({ clickId: marker?.clickId ?? "", line: 0 });
 * await clickGutter({ clickId: marker?.menu[0]?.clickId ?? "", line: 0, offset: 2 });
 * @param click - The `clickId`, the line (from zero), and optionally the file and the offset (0).
 */
export async function clickGutter({
  clickId,
  line,
  path = "/test/file.txt",
  offset = 0
}: {
  clickId: string;
  line: number;
  path?: string;
  offset?: number;
}) {
  await routeGutterClick({
    clickId,
    path,
    line,
    offset
  });
}
