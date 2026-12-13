import { z } from "zod";

/** What raised a problem; `tooling/crates/problem-feed/src/schema.rs` and the host's `DevProblems.kt` use the same names. */
export const ProblemSource = {
  FRAMEWORK_BUILD: "framework-build",
  USER_BUILD: "user-build",
  HOST_SWAP: "host-swap",
  APP: "app",
  PROTOCOL: "protocol",
  SVELTE_HOT: "svelte-hot",
  WEB_HOT: "web-hot",
  DEV_SERVER: "dev-server",
  IDE_ERROR: "ide-error"
} as const;

/** How bad a problem is. */
export const ProblemSeverity = {
  ERROR: "error",
  WARNING: "warning"
} as const;

/** Who a problem is the news of: the developer's edit, the JVM's limits, or the dev tooling itself. */
export const ProblemCause = {
  TRANSIENT: "transient",
  HELD: "held",
  INTERNAL: "internal",
  ADVICE: "advice"
} as const;

/** Whether a line raises its problem or says it went away. */
export const ProblemState = {
  RAISED: "raised",
  RECOVERED: "recovered"
} as const;

/** One line of the problem feed. */
export const problemSchema = z.object({
  time: z.string(),
  plugin: z.string(),
  source: z.enum(ProblemSource),
  severity: z.enum(ProblemSeverity),
  cause: z.enum(ProblemCause),
  title: z.string(),
  detail: z.string(),
  file: z.string().optional(),
  line: z.number().int().positive().optional(),
  column: z.number().int().positive().optional(),
  code: z.string().optional(),
  state: z.enum(ProblemState)
});

/** One line of the problem feed, as read. */
export type Problem = z.infer<typeof problemSchema>;

/** What the addon's `readProblems` answers: the feed read and the problems that stand in it. */
export const problemAnswerSchema = z.object({
  file: z.string(),
  problems: z.array(problemSchema)
});
