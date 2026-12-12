import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { decodePng, encodePng } from "#src/css/previews/cursor/files/png.js";
import {
  cssValuePreviews,
  cursorHover,
  cursorInlays,
  cursorUrlCompletion,
  defineCursors,
  loadCursorFile
} from "#src/css/previews/index.js";

const SIZE = 4;
const HOTSPOT = {
  x: 1,
  y: 2
};
const RED = [255, 0, 0, 255];

function raster() {
  const rgba = Buffer.alloc(SIZE * SIZE * RED.length);
  for (let index = 0; index < SIZE * SIZE; index++) {
    rgba.set(RED, index * RED.length);
  }
  return {
    width: SIZE,
    height: SIZE,
    rgba
  };
}

function iconFile({ data, type }: { data: Buffer; type: number }) {
  const header = Buffer.alloc(22);
  header.writeUInt16LE(type, 2);
  header.writeUInt16LE(1, 4);
  header[6] = SIZE;
  header[7] = SIZE;
  header.writeUInt16LE(HOTSPOT.x, 10);
  header.writeUInt16LE(HOTSPOT.y, 12);
  header.writeUInt32LE(data.length, 14);
  header.writeUInt32LE(22, 18);
  return Buffer.concat([header, data]);
}

function bitmap32() {
  const dib = Buffer.alloc(40 + SIZE * SIZE * 4 + SIZE * 4);
  dib.writeUInt32LE(40, 0);
  dib.writeInt32LE(SIZE, 4);
  dib.writeInt32LE(SIZE * 2, 8);
  dib.writeUInt16LE(1, 12);
  dib.writeUInt16LE(32, 14);
  for (let index = 0; index < SIZE * SIZE; index++) {
    dib.set([0, 0, 255, 255], 40 + index * 4);
  }
  return dib;
}

function ani(frame: Buffer) {
  const icon = Buffer.concat([Buffer.from("icon"), Buffer.from(Uint32Array.of(frame.length).buffer), frame]);
  const list = Buffer.concat([
    Buffer.from("LIST"),
    Buffer.from(Uint32Array.of(icon.length + 4).buffer),
    Buffer.from("fram"),
    icon
  ]);
  const body = Buffer.concat([Buffer.from("ACON"), list]);
  return Buffer.concat([Buffer.from("RIFF"), Buffer.from(Uint32Array.of(body.length).buffer), body]);
}

const folder = mkdtempSync(join(tmpdir(), "cursor-files-"));
writeFileSync(
  join(folder, "png.cur"),
  iconFile({
    data: encodePng(raster()),
    type: 2
  })
);
writeFileSync(
  join(folder, "bmp.cur"),
  iconFile({
    data: bitmap32(),
    type: 2
  })
);
writeFileSync(
  join(folder, "move.ani"),
  ani(
    iconFile({
      data: bitmap32(),
      type: 2
    })
  )
);
writeFileSync(join(folder, "plain.png"), encodePng(raster()));
writeFileSync(join(folder, "shape.svg"), '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"></svg>');
writeFileSync(join(folder, "notes.txt"), "no");
const stylesheet = join(folder, "app.css");

test("a png encodes and decodes back to the same pixels", () => {
  assert.deepEqual(decodePng(encodePng(raster()))?.rgba, raster().rgba);
});

test("png, bmp, animated and plain cursor files decode, with the file's hotspot for a cursor", async () => {
  for (const name of ["png.cur", "bmp.cur", "move.ani"]) {
    const file = await loadCursorFile(join(folder, name));
    assert.deepEqual(
      [file?.size, file?.hotspot],
      [
        {
          width: SIZE,
          height: SIZE
        },
        HOTSPOT
      ],
      name
    );
    assert.deepEqual(file?.raster?.rgba.subarray(0, 4), Buffer.from(RED), name);
  }
  const plain = await loadCursorFile(join(folder, "plain.png"));
  assert.equal(plain?.hotspot, undefined);
  assert.deepEqual((await loadCursorFile(join(folder, "shape.svg")))?.size, {
    width: 24,
    height: 24
  });
  assert.equal(await loadCursorFile(join(folder, "notes.txt")), undefined);
  assert.equal(await loadCursorFile(join(folder, "missing.cur")), undefined);
});

test("hover on a url shows the picture, the pointer, the size and the fallback", async () => {
  const text = ".a { cursor: url(png.cur) 3 3, grab; }";
  const hover = await cursorHover({
    text,
    path: stylesheet,
    offset: text.indexOf("png")
  });
  assert.equal(text.slice(hover?.start, hover?.end), "url(png.cur) 3 3");
  assert.match(
    hover?.html ?? "",
    /<img src="data:image\/png;base64,[^"]+">.*4 × 4 · hotspot 3, 3 · .* B · fallback grab/u
  );
  const own = await cursorHover({
    text: ".a { cursor: url('bmp.cur'), auto; }",
    path: stylesheet,
    offset: 20
  });
  assert.match(own?.html ?? "", /hotspot 1, 2/u);
});

test("a url in a style block and a style attribute is found; elsewhere it is not", async () => {
  const svelte = join(folder, "a.svelte");
  const inlays = await cursorInlays({
    text: '<div style="cursor: url(png.cur) 0 0, auto"></div><style>a { cursor: url(shape.svg), auto }</style>',
    path: svelte
  });
  assert.equal(inlays.length, 2);
  assert.deepEqual(
    await cursorInlays({
      text: "<script>const a = 'cursor: url(png.cur)'</script>",
      path: svelte
    }),
    []
  );
  assert.deepEqual(
    await cursorInlays({
      text: ".a { cursor: url(missing.cur) }",
      path: stylesheet
    }),
    []
  );
});

test("inside url() the cursor files and folders are offered, with their pictures", async () => {
  const text = ".a { cursor: url(./m";
  const rows = await cursorUrlCompletion({
    text,
    path: stylesheet,
    offset: text.length
  });
  assert.ok(Array.isArray(rows));
  const labels = rows.map(row => row.label);
  assert.ok(
    ["png.cur", "move.ani", "shape.svg"].every(label => labels.includes(label)) && !labels.includes("notes.txt")
  );
  assert.equal(rows.find(row => row.label === "png.cur")?.detail, "4 × 4 · hotspot 1, 2");
  assert.equal(text.length - (rows[0]?.replaceStart ?? 0), 1);
  const keywords = await cssValuePreviews({
    text: ".a { cursor: | }".replace("|", ""),
    path: stylesheet,
    offset: 12,
    foreground: "#fff"
  });
  assert.ok(!Array.isArray(keywords) && keywords.items.length > 0);
});

test("a registered cursor is a row of its own, replaces the built-in picture, and has a hover", async () => {
  defineCursors({
    "-app-pick": {
      image: {
        svg: "<svg/>"
      },
      hotspot: {
        x: 2,
        y: 14
      }
    },
    grab: {
      image: {
        svg: '<svg id="g"/>'
      }
    }
  });
  const text = ".a { cursor: -app-pick; }";
  const result = await cssValuePreviews({
    text,
    path: stylesheet,
    offset: 12,
    foreground: "#fff"
  });
  assert.ok(!Array.isArray(result));
  assert.deepEqual(result.items.find(item => item.label === "-app-pick")?.enrich, false);
  const grab = result.items.find(item => item.label === "grab");
  assert.deepEqual([grab?.enrich, grab?.image], [true, { svg: '<svg id="g"/>' }]);
  assert.equal(result.items.filter(item => item.label === "grab").length, 1);
  const hover = await cursorHover({
    text,
    path: stylesheet,
    offset: 15
  });
  assert.match(hover?.html ?? "", /hotspot 2, 14/u);
});
