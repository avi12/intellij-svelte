import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { connectIde } from "#src/ide/connection.js";
import { handOverRun } from "#src/ide/session.js";
import type { Frame } from "#src/messaging/frame.js";
import { AudioOutputCommand } from "#src/protocol/areas/platform/audio.js";
import { AudioMessageType } from "#src/protocol/areas/platform/audio.js";
import { createIdeLink } from "#src/protocol/link.js";
import { MemoryEnd } from "#src/transport/memory.js";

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
function startFakeHost() {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  const plugin = createIdeLink({
    transport: pluginEnd,
    onClosed() {}
  });
  const lines = new Map<number, FakeLine>();
  const closed: number[] = [];
  host.onMessage(AudioMessageType.OPEN_AUDIO_OUTPUT, ({ data }) => {
    lines.set(data.audioId, {
      written: 0,
      played: 0,
      commands: [],
      writes: 0
    });
  });
  host.onMessage(AudioMessageType.WRITE_AUDIO_OUTPUT, ({ data }) => {
    const line = lines.get(data.audioId);
    if (line) {
      line.written += Buffer.from(data.pcm, "base64").length / FRAME_BYTES;
      line.writes += 1;
    }
  });
  host.onMessage(AudioMessageType.CONTROL_AUDIO_OUTPUT, ({ data }) => {
    const line = lines.get(data.audioId);
    line?.commands.push(data.command);

    const isFlush = data.command === AudioOutputCommand.FLUSH;
    if (line && isFlush) {
      line.written = 0;
      line.played = 0;
    }
  });
  host.onMessage(AudioMessageType.AUDIO_OUTPUT_STATUS, ({ data }) => {
    const line = lines.get(data.audioId);
    return {
      playedFrames: line?.played ?? 0,
      writtenFrames: line?.written ?? 0
    };
  });
  host.onMessage(AudioMessageType.CLOSE_AUDIO, ({ data }) => {
    closed.push(data.audioId);
  });
  connectIde(plugin);
  return {
    lines,
    closed,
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

test("setSinkId moves the player to another speaker and keeps the position", async () => {
  const host = startFakeHost();
  const player = new AudioPlayer();
  await player.load({
    pcm: pcmOf(5000),
    sampleRate: SAMPLE_RATE,
    channels: 1
  });
  player.currentTime = 2;
  await player.setSinkId("Speaker B");
  assert.equal(player.sinkId, "Speaker B");
  assert.equal(player.currentTime, 2);
  await delay(10);
  assert.equal(host.lines.size, 2);
  assert.equal(host.closed.length, 1);
  player.close();
  host.stop();
});

test("a clip that plays as its run is handed over plays on to its end, then closes", async () => {
  const host = startFakeHost();
  const player = new AudioPlayer({ pollIntervalMs: 5 });
  await player.load({
    pcm: pcmOf(3000),
    sampleRate: SAMPLE_RATE,
    channels: 1
  });
  const [line] = [...host.lines.values()];
  await player.play();
  handOverRun(() => player.close());
  await delay(30);
  assert.equal(player.paused, false);
  assert.deepEqual(host.closed, []);

  playTo({
    line,
    frames: 3000
  });
  await delay(30);
  assert.equal(player.ended, true);
  assert.equal(host.closed.length, 1);
  host.stop();
});
