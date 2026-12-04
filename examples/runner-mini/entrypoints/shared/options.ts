import { z } from "zod";

/** What each configuration saves; every option has a default, which a new configuration starts with. */
export const options = z.object({
  script: z.string().default(""),
  argument: z.string().default("")
});

export type Options = z.output<typeof options>;
