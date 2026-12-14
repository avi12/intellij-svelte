import type { AudioFailure } from "#src/protocol/areas/platform/audio.js";
import { AudioMessageType } from "#src/protocol/areas/platform/audio.js";
import type { MediaDevice, MediaSource } from "#src/protocol/areas/web/runtime/media.js";
import { MediaMessageType } from "#src/protocol/areas/web/runtime/media.js";

import type { FakeAreaContext } from "./context.ts";

/**
 * What the fake IDE answers, and the moves a test can make, for navigator.mediaDevices. No device or screen of the
 * machine is ever opened.
 */
export function mediaFake({ host, settle }: FakeAreaContext) {
  let devices: MediaDevice[] = [];
  let choice: MediaSource | null = null;
  let frame: Uint8Array | null = null;
  let failure: AudioFailure | null = null;
  const microphones: {
    audioId: number;
    sampleRate: number;
    deviceId: string | null;
  }[] = [];
  const closedAudio: number[] = [];
  host.onMessage(MediaMessageType.LIST_MEDIA_DEVICES, () => devices);
  host.onMessage(MediaMessageType.CHOOSE_MEDIA_SOURCE, () => choice);
  host.onMessage(MediaMessageType.CAPTURE_DISPLAY, () =>
    frame ? { png: Buffer.from(frame).toString("base64") } : null
  );
  host.onMessage(AudioMessageType.OPEN_AUDIO_INPUT, ({ data }) => {
    microphones.push(data);
    return { failure };
  });
  host.onMessage(AudioMessageType.CLOSE_AUDIO, ({ data }) => {
    closedAudio.push(data.audioId);
  });

  async function sendInput({ pcm, level, error }: { pcm: Uint8Array; level: number; error: AudioFailure | null }) {
    await host.sendMessage(AudioMessageType.AUDIO_INPUT_EVENT, {
      audioId: microphones.at(-1)?.audioId ?? 0,
      pcm: Buffer.from(pcm).toString("base64"),
      level,
      error
    });
    await settle();
  }

  return {
    /** Every microphone the plugin opened, in order. */
    microphones,
    /** The numbers of the audio lines the plugin closed. */
    closedAudio,
    /** The microphones and speakers the machine has. */
    setMediaDevices(...next: MediaDevice[]) {
      devices = next;
    },
    /** What the user picks in the next choosers; `null` is a dialog that was closed. */
    chooseMediaSource(source: MediaSource | null) {
      choice = source;
    },
    /** The PNG bytes the next captures of a shared screen give; `null` is a source that is gone. */
    setDisplayFrame(png: Uint8Array | null) {
      frame = png;
    },
    /** What opening a microphone fails with from now on; `null` lets it open. */
    failMicrophone(next: AudioFailure | null) {
      failure = next;
    },
    /** The last microphone opened hears these samples. */
    async sendMicrophoneAudio({ pcm, level = 0 }: { pcm: Uint8Array; level?: number }) {
      await sendInput({
        pcm,
        level,
        error: null
      });
    },
    /** The last microphone opened goes away. */
    async endMicrophone(error: AudioFailure) {
      await sendInput({
        pcm: new Uint8Array(),
        level: 0,
        error
      });
    }
  };
}
