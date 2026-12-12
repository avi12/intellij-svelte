import assert from "node:assert/strict";
import { test } from "node:test";

import { clickGutter } from "./click-gutter.ts";
import { runProvider } from "./run-provider.ts";

const RED: `#${string}` = "#ff0000";
const lineDocument = {
  text: "ab\ncde"
};

test("runProvider answers for a line markers provider, and clickGutter runs what its icon and menu name", async () => {
  const clicked: string[] = [];
  const [marker] = await runProvider({
    kind: "markers",
    provider: {
      filePatterns: ["*.md"],
      run: () => [
        {
          offset: 0,
          label: "Run",
          onClick: ({ line }) => clicked.push(`run ${line}`),
          menu: [
            {
              title: "Copy",
              onClick: ({ offset }) => clicked.push(`copy ${offset}`)
            }
          ]
        }
      ]
    },
    document: {
      text: "# Title"
    }
  });
  assert.equal(marker?.icon, "AllIcons.Gutter.ImplementedMethod");
  await clickGutter({
    clickId: marker?.clickId ?? "",
    line: 0
  });
  await clickGutter({
    clickId: marker?.menu[0]?.clickId ?? "",
    line: 0,
    offset: 2
  });
  assert.deepEqual(clicked, ["run 0", "copy 2"]);
});

test("runProvider answers for a gutter text provider with defaults, and clickGutter runs a line's onClick", async () => {
  const clicked: number[] = [];
  const [first, second] = await runProvider({
    kind: "gutter-text",
    provider: {
      filePatterns: ["*.md"],
      run: ({ text }) =>
        text.split("\n").map((row, line) => ({
          line,
          text: String(row.length),
          color: "#888888",
          onClick: ({ line: clickedLine }) => clicked.push(clickedLine)
        }))
    },
    document: lineDocument
  });
  assert.deepEqual(
    {
      ...first,
      clickId: undefined
    },
    {
      line: 0,
      text: "2",
      color: "#888888",
      isBold: false,
      isItalic: false,
      clickId: undefined,
      menu: []
    }
  );
  await clickGutter({
    clickId: second?.clickId ?? "",
    line: 1
  });
  assert.deepEqual(clicked, [1]);
});

test("runProvider answers for a colors provider with the swatches of the gutter", async () => {
  const colors = await runProvider({
    kind: "colors",
    provider: {
      filePatterns: ["*.css"],
      run: () => [
        {
          start: 0,
          end: 7,
          color: RED
        }
      ]
    },
    document: {
      text: "#ff0000"
    }
  });
  assert.deepEqual(colors, [
    {
      start: 0,
      end: 7,
      color: "#ff0000"
    }
  ]);
});
