import assert from "node:assert/strict";
import { test } from "node:test";

import { setUpDevices } from "#src/web-apis/devices/fixtures/setup.js";
import { videoDocumentation, videoImage, videoPreview } from "#src/web-apis/devices/video/preview.js";

const PNG_BASE64 = "iVBORw==";
const CLIP_SECONDS = 83.5;
const AT_SECONDS = 2;
const AT_MILLIS = 2000;
const SIZE = 64;

test("a video's picture is the png a gutter icon takes, with its length and codec", async () => {
  const { devices } = await setUpDevices();
  const preview = await videoPreview("C:/clips/intro.mp4", {
    at: AT_SECONDS,
    size: SIZE
  });
  assert.deepEqual(preview.image, { png: PNG_BASE64 });
  assert.equal(preview.duration, CLIP_SECONDS);
  assert.equal(preview.codec, "H.264");
  assert.deepEqual([preview.width, preview.height], [1920, 1080]);
  // A drive path is relative off Windows, so the project folder may come before it
  assert.ok(
    devices.log.some(line => line.startsWith("thumbnail ") && line.endsWith(`clips/intro.mp4 ${AT_MILLIS} ${SIZE}`))
  );
});

test("videoImage is the first frame as a plain picture", async () => {
  await setUpDevices();
  assert.deepEqual(await videoImage("C:/clips/intro.mp4"), { png: PNG_BASE64 });
});

test("a file that is no video rejects naming the file", async () => {
  await setUpDevices();
  await assert.rejects(
    videoPreview("C:/notes.txt"),
    error => error instanceof DOMException && error.name === "NotSupportedError" && error.message.includes("notes.txt")
  );
});

test("a wrong extension is said once and the preview still works", async () => {
  await setUpDevices();
  const warnings: string[] = [];
  const original = console.warn;
  console.warn = (message: string) => warnings.push(message);
  try {
    await videoPreview("C:/webm/clip.mp4");
    await videoPreview("C:/webm/clip.mp4");
  } finally {
    console.warn = original;
  }

  assert.equal(warnings.length, 1);
  assert.match(warnings[0] ?? "", /Rename it to \.webm/u);
});

test("the documentation shows the frame with its length, size and codec", async () => {
  await setUpDevices();
  const html = await videoDocumentation("C:/clips/intro.mp4");
  assert.match(html, /^<img src="data:image\/png;base64,iVBORw==">/u);
  assert.match(html, /1:24 &middot; 1920x1080 &middot; H\.264/u);
});
