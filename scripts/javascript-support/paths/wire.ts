import { z } from "zod";

/** What starts a line of stdout that is a report, before its JSON. */
export const REPORT_PREFIX = "[feature] ";
/** What the entry reports once every source has been loaded. */
export const DONE_KEY = "done";

export const reportSchema = z.object({
  key: z.string(),
  version: z.number(),
  value: z.unknown().optional(),
  error: z.string().optional()
});

/** What one part of a source answered, or what it threw. */
export type Report = z.infer<typeof reportSchema>;
