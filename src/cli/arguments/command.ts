/** What the CLI does: each command prepares the host project, and all but `prepare` hand it to Gradle. */
export const Command = {
  INIT: "init",
  /** Before the rename to `init`; still runs, and says so. */
  CREATE: "create",
  PREPARE: "prepare",
  BUILD: "build",
  ZIP: "zip",
  CHECK: "check",
  DEV: "dev",
  TEST: "test",
  METADATA: "metadata",
  PROBLEMS: "problems",
  STATUS: "status",
  FETCH: "fetch",
  SIGN: "sign",
  SUBMIT: "submit",
  /** Before the rename to `submit`; still runs, and says so. */
  PUBLISH: "publish"
} as const;
