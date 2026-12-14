import assert from "node:assert/strict";
import { test } from "node:test";

import { DialogsMessageType } from "#src/protocol/areas/ui/dialogs.js";
import { createFakeIde } from "#src/testing/fake-ide.js";
import { installDevicesAddon } from "#src/web-apis/devices/addon/load.js";
import { enableCameras } from "#src/web-apis/devices/camera/camera.js";
import { createFakeDevices } from "#src/web-apis/devices/fixtures/fake-addon.js";
import { setUpDevices } from "#src/web-apis/devices/fixtures/setup.js";
import { ImageCapture } from "#src/web-apis/media/capture/image-capture.js";
import { mediaDevices } from "#src/web-apis/media/devices.js";
import { MediaStreamTrackState, RecorderMimeType } from "#src/web-apis/media/enums.js";
import { MediaStreamTrackProcessor } from "#src/web-apis/media/record/processor.js";
import type { VideoFrame } from "#src/web-apis/media/record/processor.js";
import { MediaRecorder } from "#src/web-apis/media/record/recorder.js";

const RED_PIXEL = new Uint8Array([255, 0, 0, 255]);
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47];

enableCameras();

function hasName(name: string) {
  return (error: unknown) => error instanceof DOMException && error.name === name;
}

test("a camera is listed, asks the user, and gives its pictures to every reader", async () => {
  const { devices, ide } = await setUpDevices();
  const kinds = (await mediaDevices.enumerateDevices()).map(device => device.kind);
  assert.deepEqual(kinds, ["videoinput"]);

  devices.frames.push({
    width: 1,
    height: 1,
    sequence: 1,
    data: RED_PIXEL
  });
  const stream = await mediaDevices.getUserMedia({
    video: {
      width: 1,
      height: 1
    }
  });
  assert.deepEqual(devices.log, ["open cam-1 1x1"]);
  const [track] = stream.getVideoTracks();
  assert.ok(track);
  assert.equal(track.getSettings().deviceId, "cam-1");

  const capture = new ImageCapture(track);
  const picture = await capture.grabFrame();
  assert.deepEqual([...picture.data], [...RED_PIXEL]);
  const photo = new Uint8Array(await (await capture.takePhoto()).arrayBuffer());
  assert.deepEqual([...photo.subarray(0, 4)], PNG_SIGNATURE);

  const reader = new MediaStreamTrackProcessor<VideoFrame>({ track }).readable.getReader();
  const { value } = await reader.read();
  assert.equal(value?.codedWidth, 1);
  await reader.cancel();

  track.stop();
  assert.deepEqual(devices.log, ["open cam-1 1x1", "close cam-1"]);
  assert.equal(track.readyState, MediaStreamTrackState.ENDED);
  await ide.stop();
});

test("a refused camera rejects, and a swapped addon ends the track", async () => {
  const devices = createFakeDevices();
  installDevicesAddon(devices.addon);
  const ide = await createFakeIde();
  let button = 1;
  ide.answer(DialogsMessageType.SHOW_MESSAGE, () => button);
  await assert.rejects(mediaDevices.getUserMedia({ video: true }), hasName("NotAllowedError"));
  assert.deepEqual(devices.log, []);

  button = 0;
  await assert.rejects(
    mediaDevices.getUserMedia({
      video: {
        deviceId: {
          exact: "nope"
        }
      }
    }),
    hasName("OverconstrainedError")
  );
  const stream = await mediaDevices.getUserMedia({ video: true });
  const [track] = stream.getVideoTracks();
  assert.ok(track);
  const ended = new Promise(resolve => track.addEventListener("ended", resolve));
  new ImageCapture(track).grabFrame().catch(() => {});
  installDevicesAddon(createFakeDevices().addon);
  await ended;
  assert.equal(track.readyState, MediaStreamTrackState.ENDED);
  await ide.stop();
});

test("a camera is recorded as a Motion JPEG AVI that arrives at stop", async () => {
  const { devices, ide } = await setUpDevices();
  devices.frames.push({
    width: 1,
    height: 1,
    sequence: 1,
    data: RED_PIXEL
  });
  const stream = await mediaDevices.getUserMedia({
    video: {
      width: 1,
      height: 1
    }
  });
  const recorder = new MediaRecorder(stream, { mimeType: RecorderMimeType.AVI });
  const files: Blob[] = [];
  recorder.ondataavailable = ({ data }) => files.push(data);
  const stopped = new Promise(resolve => {
    recorder.onstop = resolve;
  });
  recorder.start();
  await new Promise(resolve => setTimeout(resolve, 50));
  recorder.stop();
  await stopped;

  assert.equal(files.length, 1);
  const [file] = files;
  const bytes = Buffer.from((await file?.arrayBuffer()) ?? new ArrayBuffer(0));
  assert.equal(bytes.toString("ascii", 0, 4), "RIFF");
  assert.ok(bytes.includes(Buffer.from([0xff, 0xd8, 1, 1, 0xff, 0xd9])), "the encoded picture is in the file");
  await ide.stop();
});
