// The state of the running test runs: each turns the process's output into the messages of the IDE's test tree.

import type { TestReporter } from "#src/pipeline/kinds/execution/tests/test-results.js";

import { createServiceMessages } from "./service-messages.ts";

interface Session {
  readonly report: TestReporter;
  readonly messages: ReturnType<typeof createServiceMessages>;
  rest: string;
}

/**
 * Translates the output of test runs, chunk by chunk.
 *
 * @returns `read`, which takes a chunk of one run and returns what its console is to show.
 * @example
 *   const output = createTestOutput();
 *   const shown = output.read({ run: "1", text: "ok 1 - adds\n", isDone: true, createReporter: tapReporter });
 */
export function createTestOutput() {
  const sessions = new Map<string, Session>();

  function readLine({ session, line }: { session: Session; line: string }) {
    try {
      return [session.report(line) ?? []].flat().flatMap(result => session.messages.write(result));
    } catch (error) {
      return [`The test reporter threw on "${line}": ${error instanceof Error ? error.message : String(error)}`];
    }
  }

  return {
    read({
      run,
      text,
      isDone,
      createReporter
    }: {
      run: string;
      text: string;
      isDone: boolean;
      createReporter(): TestReporter;
    }) {
      let session = sessions.get(run);
      const lines: string[] = [];
      if (!session) {
        session = {
          report: createReporter(),
          messages: createServiceMessages(),
          rest: ""
        };
        sessions.set(run, session);
        lines.push(...session.messages.start());
      }

      const parts = `${session.rest}${text}`.split("\n");
      session.rest = parts.pop() ?? "";

      if (isDone && session.rest !== "") {
        parts.push(session.rest);
      }

      for (const part of parts) {
        const line = part.replace(/\r$/u, "");
        lines.push(
          line,
          ...readLine({
            session,
            line
          })
        );
      }

      if (isDone) {
        lines.push(
          ...readLine({
            session,
            line: ""
          }),
          ...session.messages.finish()
        );
        sessions.delete(run);
      }

      return lines.map(line => `${line}\n`).join("");
    }
  };
}
