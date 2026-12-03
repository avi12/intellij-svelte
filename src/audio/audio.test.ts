import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { connectIde } from "#src/ide/connection.js";
import type { Frame } from "#src/messaging/frame.js";
import { AudioInputFailure, AudioOutputCommand } from "#src/protocol/areas/platform/audio.js";
import type { AudioFailure, AudioInputEvent } from "#src/protocol/areas/platform/audio.js";
import { createIdeLink } from "#src/protocol/link.js";
import { MessageType } from "#src/protocol/names/message-type.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { AudioInput, AudioInputError, listAudioInputs, routeAudioInputEvent } from "./audio-input.ts";
import { AudioOutput } from "./audio-output.ts";
import { AudioPlayer } from "./audio-player.ts";

const SAMPLE_RATE = 1000;
const FRAME_BYTES = 2;

interface FakeLine {
  written: number;
  played: number;
  commands: string[];
  writes: number;
}

/** A host that keeps what the app told its lines, and lets the test play frames by hand. */
function startFakeHost({ openInput }: { openInput?: (deviceId: string | null) => AudioFailure | null } = {}) {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  const plugin = createIdeLink({
    transport: pluginEnd,
    onClosed() {}
  });
  const lines = new Map<number, FakeLine>();
  const closed: number[] = [];
  const inputIds: number[] = [];
  host.onMessage(MessageType.OPEN_AUDIO_OUTPUT, ({ data }) => {
    lines.set(data.audioId, {
      written: 0,
      played: 0,
      commands: [],
      writes: 0
    });
  });
  host.onMessage(MessageType.WRITE_AUDIO_OUTPUT, ({ data }) => {
    const line = lines.get(data.audioId);
    if (line) {
      line.written += Buffer.from(data.pcm, "base64").length / FRAME_BYTES;
      line.writes += 1;
    }
  });
  host.onMessage(MessageType.CONTROL_AUDIO_OUTPUT, ({ data }) => {
    const line = lines.get(data.audioId);
    line?.commands.push(data.command);

    const isFlush = data.command === AudioOutputCommand.FLUSH;
    if (line && isFlush) {
      line.written = 0;
      line.played = 0;
    }
  });
  host.onMessage(MessageType.AUDIO_OUTPUT_STATUS, ({ data }) => {
    const line = lines.get(data.audioId);
    return {
      playedFrames: line?.played ?? 0,
      writtenFrames: line?.written ?? 0
    };
  });
  host.onMessage(MessageType.CLOSE_AUDIO, ({ data }) => {
    closed.push(data.audioId);
  });
  host.onMessage(MessageType.LIST_AUDIO_INPUTS, () => [
    {
      id: "Mic A",
      name: "Mic A"
    }
  ]);
  host.onMessage(MessageType.OPEN_AUDIO_INPUT, ({ data }) => {
    inputIds.push(data.audioId);
    const failure = openInput?.(data.deviceId) ?? null;
    return { failure };
  });
  plugin.onMessage(MessageType.AUDIO_INPUT_EVENT, ({ data }) => routeAudioInputEvent(data));
  connectIde(plugin);
  return {
    lines,
    closed,
    inputIds,
    sendInput(event: AudioInputEvent) {
      return host.sendMessage(MessageType.AUDIO_INPUT_EVENT, event);
    },
    stop() {
      connectIde(null);
      host.close();
    }
  };
}

/** Plays frames of a fake line by hand. */
function playTo({ line, frames }: { line: FakeLine | undefined; frames: number }) {
  if (line) {
    line.played = frames;
  }
}

function pcmOf(frames: number) {
  return new Uint8Array(frames * FRAME_BYTES).fill(1);
}

test("an output writes in order, reports its frames and flushes", async () => {
  const host = startFakeHost();
  const output = await AudioOutput.open({
    sampleRate: SAMPLE_RATE,
    channels: 1
  });
  output.write(pcmOf(100));
  output.pause();
  output.flush();
  const status = await output.status();
  const [line] = [...host.lines.values()];
  assert.deepEqual(line?.commands, [AudioOutputCommand.PAUSE, AudioOutputCommand.FLUSH]);
  assert.deepEqual(status, {
    playedFrames: 0,
    writtenFrames: 0
  });
  output.close();
  output.write(pcmOf(10));
  await delay(10);
  assert.equal(line?.writes, 1);
  assert.equal(host.closed.length, 1);
  host.stop();
});

test("a long write is cut into bounded messages", async () => {
  const host = startFakeHost();
  const output = await AudioOutput.open({
    sampleRate: SAMPLE_RATE,
    channels: 1
  });
  output.write(pcmOf(40_000));
  await output.status();
  const [line] = [...host.lines.values()];
  assert.equal(line?.written, 40_000);
  assert.ok((line?.writes ?? 0) > 1);
  host.stop();
});

test("a microphone hears its chunks, the level and the failure that ends it", async () => {
  const host = startFakeHost();
  const input = await AudioInput.open({ deviceId: "Mic A" });
  const heard: number[] = [];
  const failures: AudioInputError[] = [];
  input.ondata = ({ pcm, level }) => heard.push(pcm.length, level);
  input.onerror = error => failures.push(error);
  await host.sendInput({
    audioId: host.inputIds[0] ?? -1,
    pcm: Buffer.from([1, 2, 3, 4]).toString("base64"),
    level: 0.5,
    error: null
  });
  await host.sendInput({
    audioId: host.inputIds[0] ?? -1,
    pcm: "",
    level: 0,
    error: {
      reason: AudioInputFailure.MISSING,
      message: "unplugged"
    }
  });
  await host.sendInput({
    audioId: host.inputIds[0] ?? -1,
    pcm: "",
    level: 0,
    error: null
  });
  assert.deepEqual(heard, [4, 0.5]);
  assert.equal(failures[0]?.reason, AudioInputFailure.MISSING);
  host.stop();
});

test("a microphone that cannot open rejects with the host's reason", async () => {
  const host = startFakeHost({
    openInput: () => ({
      reason: AudioInputFailure.DENIED,
      message: "Allow the microphone"
    })
  });
  await assert.rejects(AudioInput.open(), (error: unknown) => {
    assert.ok(error instanceof AudioInputError);
    assert.equal(error.reason, AudioInputFailure.DENIED);
    assert.equal(error.message, "Allow the microphone");
    return true;
  });
  host.stop();
});

test("the host's microphones are listed", async () => {
  const host = startFakeHost();
  assert.deepEqual(await listAudioInputs(), [
    {
      id: "Mic A",
      name: "Mic A"
    }
  ]);
  host.stop();
});

test("a player feeds at most two seconds ahead, tracks the frames played and ends", async () => {
  const host = startFakeHost();
  const player = new AudioPlayer({ pollIntervalMs: 5 });
  const events: string[] = [];
  for (const type of ["play", "pause", "ended"]) {
    player.addEventListener(type, () => events.push(type));
  }

  await player.load({
    pcm: pcmOf(5000),
    sampleRate: SAMPLE_RATE,
    channels: 1
  });
  const [line] = [...host.lines.values()];
  assert.equal(player.duration, 5);
  assert.equal(player.paused, true);
  await player.play();
  await delay(30);
  assert.equal(line?.written, 2000);
  assert.equal(player.paused, false);

  playTo({
    line,
    frames: 2000
  });

  await delay(30);
  assert.equal(line?.written, 4000);
  playTo({
    line,
    frames: 5000
  });

  await delay(30);
  assert.equal(player.ended, true);
  assert.equal(player.paused, true);
  assert.equal(player.currentTime, 5);
  assert.deepEqual(events, ["play", "ended"]);
  host.stop();
});

test("a seek flushes the line and plays on from the new place; pause holds it", async () => {
  const host = startFakeHost();
  const player = new AudioPlayer({ pollIntervalMs: 5 });
  await player.load({
    pcm: pcmOf(5000),
    sampleRate: SAMPLE_RATE,
    channels: 1
  });
  const [line] = [...host.lines.values()];
  await player.play();
  await delay(20);
  player.currentTime = 3;
  await delay(20);
  assert.ok(line?.commands.includes(AudioOutputCommand.FLUSH));
  assert.equal(line?.written, 2000);
  assert.ok(player.currentTime >= 3);
  assert.ok(player.currentTime < 3.5);
  player.pause();
  const held = player.currentTime;
  await delay(30);
  assert.equal(player.currentTime, held);
  assert.equal(line?.commands.at(-1), AudioOutputCommand.PAUSE);
  assert.equal(player.paused, true);
  host.stop();
});

test("play after the end starts the clip again", async () => {
  const host = startFakeHost();
  const player = new AudioPlayer({ pollIntervalMs: 5 });
  await player.load({
    pcm: pcmOf(100),
    sampleRate: SAMPLE_RATE,
    channels: 1
  });
  const [line] = [...host.lines.values()];
  await player.play();
  await delay(20);
  playTo({
    line,
    frames: 100
  });

  await delay(20);
  assert.equal(player.ended, true);
  await player.play();
  assert.equal(player.ended, false);
  assert.equal(player.paused, false);
  assert.equal(player.currentTime < 0.1, true);
  player.close();
  host.stop();
});
