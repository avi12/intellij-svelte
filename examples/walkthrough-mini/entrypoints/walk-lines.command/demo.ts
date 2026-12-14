import { HighlighterLayer } from "intellij-svelte/enums";
import { addHighlighters, mountEmbed, openFile, scrollTo } from "intellij-svelte/ide";

import StepNote from "./StepNote.svelte";

const DEMO_FILE_ENV = "WALKTHROUGH_DEMO_FILE";
const DEMO_START_LINE = Number(process.env["WALKTHROUGH_DEMO_START"] ?? 4);
const DEMO_END_LINE = Number(process.env["WALKTHROUGH_DEMO_END"] ?? 29);
const DEMO_FOCUS_START_LINE = Number(process.env["WALKTHROUGH_DEMO_FOCUS_START"] ?? 10);
const DEMO_FOCUS_END_LINE = Number(process.env["WALKTHROUGH_DEMO_FOCUS_END"] ?? 12);

/**
 * Dev only, off unless `WALKTHROUGH_DEMO_FILE` names a file: opens it, highlights lines DEMO_START..DEMO_END (from 0) like the walkthrough plugin does (a step layer, a focus layer on top)
 * and mounts a note under the last one, so the editor decorations can be checked without any input.
 */
export async function runDemo() {
  const path = process.env[DEMO_FILE_ENV];
  if (!path) {
    return;
  }

  await openFile({
    path,
    line: DEMO_START_LINE
  });
  await addHighlighters({
    path,
    ranges: [
      {
        startLine: DEMO_START_LINE,
        endLine: DEMO_END_LINE
      }
    ],
    style: {
      background: "color-mix(in srgb, accent 15%, background)",
      gutterColor: "accent"
    }
  });
  await addHighlighters({
    path,
    ranges: [
      {
        startLine: DEMO_FOCUS_START_LINE,
        endLine: DEMO_FOCUS_END_LINE
      }
    ],
    style: {
      background: "color-mix(in srgb, accent 34%, background)",
      layer: HighlighterLayer.SELECTION
    }
  });
  await mountEmbed({
    component: StepNote,
    props: {
      text: "Demo note",
      onnext() {},
      ondismiss() {}
    },
    path,
    afterLine: DEMO_END_LINE
  });
  await scrollTo({
    path,
    line: DEMO_END_LINE
  });
}
