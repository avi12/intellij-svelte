import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nonNegativeSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Speakers and microphones: the app sends all but `audioInputEvent`, which the host sends. */
export const AudioMessageType = {
  OPEN_AUDIO_OUTPUT: "openAudioOutput",
  WRITE_AUDIO_OUTPUT: "writeAudioOutput",
  CONTROL_AUDIO_OUTPUT: "controlAudioOutput",
  AUDIO_OUTPUT_STATUS: "audioOutputStatus",
  CLOSE_AUDIO: "closeAudio",
  LIST_AUDIO_INPUTS: "listAudioInputs",
  OPEN_AUDIO_INPUT: "openAudioInput",
  AUDIO_INPUT_EVENT: "audioInputEvent"
} as const;

/** Why a microphone could not be opened, or stopped. */
export const AudioInputFailure = {
  /** The system or the IDE may not use the microphone. */
  DENIED: "denied",
  /** There is no microphone, or none with that id. */
  MISSING: "missing",
  /** Another program holds the microphone. */
  BUSY: "busy",
  /** Anything else; the message says what. */
  FAILED: "failed"
} as const;

/** One of `AudioInputFailure`'s values. */
export type AudioInputFailure = (typeof AudioInputFailure)[keyof typeof AudioInputFailure];

/** What the app asks of a speaker line besides writing to it. */
export const AudioOutputCommand = {
  /** Drops what is queued and playing. */
  FLUSH: "flush",
  /** Holds playback where it is. */
  PAUSE: "pause",
  /** Plays on after a pause. */
  RESUME: "resume"
} as const;

/** One of `AudioOutputCommand`'s values. */
export type AudioOutputCommand = (typeof AudioOutputCommand)[keyof typeof AudioOutputCommand];

const audioIdSchema = z.object({ audioId: nonNegativeSchema });
const openOutputSchema = audioIdSchema.extend({
  sampleRate: z.int().positive(),
  channels: z.int().positive()
});
const writeOutputSchema = audioIdSchema.extend({ pcm: z.string() });
const controlOutputSchema = audioIdSchema.extend({ command: z.enum(AudioOutputCommand) });
const outputStatusSchema = z.object({
  playedFrames: nonNegativeSchema,
  writtenFrames: nonNegativeSchema
});
const deviceSchema = z.object({
  id: z.string(),
  name: z.string()
});
const openInputSchema = audioIdSchema.extend({
  sampleRate: z.int().positive(),
  deviceId: z.string().nullable()
});
const failureSchema = z.object({
  reason: z.enum(AudioInputFailure),
  message: z.string()
});
const openInputResultSchema = z.object({ failure: failureSchema.nullable() });
const inputEventSchema = audioIdSchema.extend({
  pcm: z.string(),
  level: z.number().min(0).max(1),
  error: failureSchema.nullable()
});

/** The payload naming one line, by the number the app gave it. */
type AudioId = z.infer<typeof audioIdSchema>;
/** The payload that opens a speaker line. */
type OpenOutput = z.infer<typeof openOutputSchema>;
/** The payload that queues PCM, as base64, on a speaker line. */
type WriteOutput = z.infer<typeof writeOutputSchema>;
/** The payload that flushes, pauses or resumes a speaker line. */
type ControlOutput = z.infer<typeof controlOutputSchema>;
/** How far a speaker line has got. */
export type AudioOutputStatus = z.infer<typeof outputStatusSchema>;
/** A microphone as the host lists it. */
export type AudioDevice = z.infer<typeof deviceSchema>;
/** The payload that opens a microphone line. */
type OpenInput = z.infer<typeof openInputSchema>;
/** Why a microphone failed, with the message to show. */
export type AudioFailure = z.infer<typeof failureSchema>;
/** What opening a microphone answers: nothing when it opened, else why not. */
type OpenInputResult = z.infer<typeof openInputResultSchema>;
/** A chunk of microphone PCM as base64 with its level, or the failure that ended the stream. */
export type AudioInputEvent = z.infer<typeof inputEventSchema>;

/** What each message of this area carries and what answering it returns. */
export interface AudioProtocolMap {
  [AudioMessageType.OPEN_AUDIO_OUTPUT]: ProtocolWithReturn<OpenOutput, void>;
  [AudioMessageType.WRITE_AUDIO_OUTPUT]: ProtocolWithReturn<WriteOutput, void>;
  [AudioMessageType.CONTROL_AUDIO_OUTPUT]: ProtocolWithReturn<ControlOutput, void>;
  [AudioMessageType.AUDIO_OUTPUT_STATUS]: ProtocolWithReturn<AudioId, AudioOutputStatus>;
  [AudioMessageType.CLOSE_AUDIO]: ProtocolWithReturn<AudioId, void>;
  [AudioMessageType.LIST_AUDIO_INPUTS]: ProtocolWithReturn<void, AudioDevice[]>;
  [AudioMessageType.OPEN_AUDIO_INPUT]: ProtocolWithReturn<OpenInput, OpenInputResult>;
  [AudioMessageType.AUDIO_INPUT_EVENT]: ProtocolWithReturn<AudioInputEvent, void>;
}

export const AUDIO_SCHEMAS = {
  [AudioMessageType.OPEN_AUDIO_OUTPUT]: {
    data: openOutputSchema,
    returns: nothingSchema
  },
  [AudioMessageType.WRITE_AUDIO_OUTPUT]: {
    data: writeOutputSchema,
    returns: nothingSchema
  },
  [AudioMessageType.CONTROL_AUDIO_OUTPUT]: {
    data: controlOutputSchema,
    returns: nothingSchema
  },
  [AudioMessageType.AUDIO_OUTPUT_STATUS]: {
    data: audioIdSchema,
    returns: outputStatusSchema
  },
  [AudioMessageType.CLOSE_AUDIO]: {
    data: audioIdSchema,
    returns: nothingSchema
  },
  [AudioMessageType.LIST_AUDIO_INPUTS]: {
    data: nothingSchema,
    returns: z.array(deviceSchema)
  },
  [AudioMessageType.OPEN_AUDIO_INPUT]: {
    data: openInputSchema,
    returns: openInputResultSchema
  },
  [AudioMessageType.AUDIO_INPUT_EVENT]: {
    data: inputEventSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof AudioProtocolMap, MessageSchemas>;
