// The release channels and the `publish` section of the config.

import { z } from "zod";

/** The Marketplace release channel an update goes to; `STABLE` is the one every IDE reads. */
export const ReleaseChannel = {
  STABLE: "stable",
  EAP: "eap",
  BETA: "beta",
  ALPHA: "alpha",
  NIGHTLY: "nightly"
} as const;
/** One of the values of `ReleaseChannel`. */
export type ReleaseChannel = (typeof ReleaseChannel)[keyof typeof ReleaseChannel];

export const channelSchema = z.enum(ReleaseChannel);

/** `publish` of `intellij-svelte.config.ts`; strict, so a misspelled key does not publish to the wrong place. */
export const publishSchema = z.strictObject({
  /** The release channel; `--channel` wins over it. */
  channel: channelSchema.default(ReleaseChannel.STABLE),
  /** Whether the update stays hidden after approval; `--hidden` wins over it. */
  hidden: z.boolean().default(false)
});
