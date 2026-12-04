/** The kinds of message the protocol has. */
export const DapMessageType = {
  RESPONSE: "response",
  EVENT: "event",
  REQUEST: "request"
} as const;

/** The adapter events a session acts on. */
export const DapEvent = {
  INITIALIZED: "initialized",
  STOPPED: "stopped",
  CONTINUED: "continued",
  OUTPUT: "output",
  EXITED: "exited",
  TERMINATED: "terminated"
} as const;

/** The output categories the protocol names that are not plain console text. */
export const DapOutputCategory = {
  STDOUT: "stdout",
  STDERR: "stderr",
  IMPORTANT: "important"
} as const;
