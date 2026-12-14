import { defineInlayHints } from "intellij-svelte/entrypoints";
import { matchRanges } from "intellij-svelte/language";

const HEX_COLOR = /#[0-9a-f]{6}\b/iu;
const SIZE = 12;

function swatch(color: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}"><rect x="0.5" y="0.5" width="${SIZE - 1}" height="${SIZE - 1}" rx="2" fill="${color}" stroke="#808080"/></svg>`;
}

export default defineInlayHints({
  filePatterns: ["*.md"],
  run({ text }) {
    return matchRanges({
      text,
      pattern: HEX_COLOR
    }).map(({ end, text: color }) => ({
      offset: end,
      image: {
        svg: swatch(color)
      },
      width: SIZE,
      height: SIZE,
      tooltip: `The colour ${color.toLowerCase()}`
    }));
  }
});
