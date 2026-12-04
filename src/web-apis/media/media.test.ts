import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { AudioInputFailure } from "#src/protocol/areas/platform/audio.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { ImageCapture } from "./capture/image-capture.ts";
import { mediaDevices } from "./devices.ts";
import { DisplayCaptureSurfaceType, MediaDeviceKind, RecorderMimeType, SpeechSynthesisErrorCode } from "./enums.ts";
import { MediaErrorName } from "./errors.ts";
import { MediaStreamTrackProcessor } from "./record/processor.ts";
import { MediaRecorder } from "./record/recorder.ts";
import { parseSayVoices, parseSpeechDispatcherVoices, sapiRequest } from "./speech/engines.ts";
import type { SpeechEngine } from "./speech/engines.ts";
import { SpeechSynthesis } from "./speech/synthesis.ts";
import { SpeechSynthesisUtterance } from "./speech/utterance.ts";

const MIC = {
  id: "Mic A",
  label: "Mic A",
  kind: MediaDeviceKind.AUDIO_INPUT
};
const SAMPLES = new Uint8Array([1, 2, 3, 4]);
const WAV_HEADER_BYTES = 44;

function hasName(name: string) {
  return (error: unknown) => error instanceof DOMException && error.name === name;
}

test("a microphone stream hands chunks to a processor and a recorder, and ends with its device", async () => {
  const ide = await createFakeIde();
  ide.setMediaDevices(MIC);
  const [device] = await mediaDevices.enumerateDevices();
  assert.equal(device?.kind, "audioinput");

  const stream = await mediaDevices.getUserMedia({
    audio: {
      deviceId: {
        exact: "Mic A"
      }
    }
  });
  const [track] = stream.getAudioTracks();
  assert.ok(track);
  assert.equal(ide.microphones[0]?.deviceId, "Mic A");
  const reader = new MediaStreamTrackProcessor({ track }).readable.getReader();
  const recorder = new MediaRecorder(stream);
  const blobs: Blob[] = [];
  recorder.ondataavailable = ({ data }) => blobs.push(data);
  const ended: string[] = [];
  track.addEventListener("ended", () => ended.push(track.readyState));
  recorder.start();
  await ide.sendMicrophoneAudio({
    pcm: SAMPLES,
    level: 0.5
  });
  const { value } = await reader.read();
  assert.deepEqual([...(value?.data ?? [])], [...SAMPLES]);
  assert.equal(value?.level, 0.5);

  await ide.endMicrophone({
    reason: AudioInputFailure.MISSING,
    message: "unplugged"
  });
  assert.deepEqual(ended, ["ended"]);
  assert.equal((await reader.read()).done, true);
  assert.equal(recorder.state, "inactive");
  assert.equal(blobs[0]?.size, WAV_HEADER_BYTES + SAMPLES.length);
  assert.equal(blobs[0]?.type, RecorderMimeType.WAV);
  await ide.stop();
});

test("getUserMedia rejects as a browser does, and stop releases the line", async () => {
  const ide = await createFakeIde();
  ide.setMediaDevices(MIC);
  await assert.rejects(
    mediaDevices.getUserMedia({
      audio: {
        deviceId: {
          exact: "none"
        }
      }
    }),
    hasName(MediaErrorName.OVERCONSTRAINED)
  );
  ide.failMicrophone({
    reason: AudioInputFailure.DENIED,
    message: "Allow the microphone"
  });
  await assert.rejects(mediaDevices.getUserMedia({ audio: true }), hasName(MediaErrorName.NOT_ALLOWED));
  ide.failMicrophone(null);
  const stream = await mediaDevices.getUserMedia({ audio: true });
  for (const track of stream.getTracks()) {
    track.stop();
  }

  assert.equal(stream.active, false);
  await delay(10);
  assert.equal(ide.closedAudio.length, 1);
  await ide.stop();
});

test("screen sharing is what the user picks, read one picture at a time", async () => {
  const ide = await createFakeIde();
  await assert.rejects(mediaDevices.getDisplayMedia(), hasName(MediaErrorName.NOT_ALLOWED));
  ide.chooseMediaSource({
    id: "screen:0",
    label: "Screen 1",
    surface: DisplayCaptureSurfaceType.MONITOR,
    width: 100,
    height: 50
  });
  const stream = await mediaDevices.getDisplayMedia();
  const [track] = stream.getVideoTracks();
  assert.ok(track);
  assert.equal(track.getSettings().displaySurface, "monitor");
  const capture = new ImageCapture(track);
  ide.setDisplayFrame(SAMPLES);
  const photo = await capture.takePhoto();
  assert.equal(photo.type, "image/png");
  assert.equal(photo.size, SAMPLES.length);
  ide.setDisplayFrame(null);
  await assert.rejects(capture.takePhoto(), hasName(MediaErrorName.INVALID_STATE));
  assert.equal(track.readyState, "ended");
  await ide.stop();
});

function fakeEngine() {
  const said: string[] = [];
  const finishers: (() => void)[] = [];
  const engine: SpeechEngine = {
    speak({ text }) {
      said.push(text);
      return {
        done: new Promise<void>(resolve => finishers.push(resolve)),
        cancel() {},
        pause() {},
        resume() {}
      };
    },
    voices: async () => []
  };
  return {
    said,
    finishers,
    engine
  };
}

test("speech queues utterances; cancel interrupts the current one and cancels the rest", async () => {
  const { said, finishers, engine } = fakeEngine();
  const synthesis = new SpeechSynthesis(() => engine);
  const events: string[] = [];
  const utterances = ["one", "two", "three"].map(text => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onend = () => events.push(`end ${text}`);
    utterance.onerror = ({ error }) => events.push(`${error} ${text}`);
    return utterance;
  });
  for (const utterance of utterances) {
    synthesis.speak(utterance);
  }

  assert.equal(synthesis.speaking, true);
  assert.equal(synthesis.pending, true);
  finishers[0]?.();
  await delay(5);
  synthesis.cancel();
  assert.deepEqual(said, ["one", "two"]);
  assert.deepEqual(events, [
    "end one",
    `${SpeechSynthesisErrorCode.INTERRUPTED} two`,
    `${SpeechSynthesisErrorCode.CANCELED} three`
  ]);
});

test("pause holds the queue until resume; the voices arrive with voiceschanged", async () => {
  const { said, engine } = fakeEngine();
  const synthesis = new SpeechSynthesis(() => engine);
  const changes: string[] = [];
  synthesis.onvoiceschanged = ({ type }) => changes.push(type);
  assert.deepEqual(synthesis.getVoices(), []);
  synthesis.pause();
  synthesis.speak(new SpeechSynthesisUtterance("later"));
  assert.equal(synthesis.paused, true);
  assert.deepEqual(said, []);
  synthesis.resume();
  await delay(5);
  assert.deepEqual(said, ["later"]);
  assert.deepEqual(changes, ["voiceschanged"]);
  synthesis.cancel();
});

test("the engines' voice lists are read, and markup in the text is escaped", () => {
  assert.equal(parseSayVoices("Alex                en_US    # Most people")[0]?.lang, "en-US");
  assert.equal(parseSpeechDispatcherVoices("NAME  LANGUAGE  VARIANT\n  Kal  en  none\n")[0]?.name, "Kal");
  const request = Buffer.from(sapiRequest(new SpeechSynthesisUtterance("<a>")), "base64").toString();
  assert.match(request, /&lt;a&gt;/);
});
