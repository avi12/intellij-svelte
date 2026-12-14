import assert from "node:assert/strict";
import { resolve } from "node:path";
import { test } from "node:test";

import { PROVIDER, startFakeHost } from "#src/app/features/language/tests/fixtures.js";
import { BuildSystemMessageType } from "#src/protocol/areas/project/build-system.js";

import { buildSystemFeature } from "./build-system.ts";

const PROJECT_PATH = "C:/project";

type Resolve = Parameters<typeof buildSystemFeature>[0][string]["resolve"];

async function resolved({ resolve, provider = PROVIDER }: { resolve: Resolve; provider?: string }) {
  const { host, stop } = await startFakeHost([
    buildSystemFeature({
      [PROVIDER]: {
        resolve
      }
    })
  ]);
  const answer = await host.sendMessage(BuildSystemMessageType.RESOLVE_BUILD_PROJECT, {
    provider,
    projectPath: PROJECT_PATH
  });
  stop();
  return answer;
}

test("a project comes back with its defaults filled in", async () => {
  const answer = await resolved({
    resolve: () => ({
      name: "notes",
      modules: [{ name: "notes" }]
    })
  });

  assert.deepEqual(answer, {
    project: {
      name: "notes",
      modules: [
        {
          name: "notes",
          path: ".",
          dependencies: []
        }
      ],
      libraries: [],
      tasks: []
    }
  });
});

test("a dependency on something the project does not list, a failure and a removed system say why", async () => {
  const unlisted = await resolved({
    resolve: () => ({
      name: "notes",
      modules: [
        {
          name: "notes",
          dependencies: [{ library: "missing" }]
        }
      ]
    })
  });
  const failed = await resolved({
    resolve() {
      throw new Error("notes.json is not JSON");
    }
  });
  const removed = await resolved({
    resolve: () => ({
      name: "notes",
      modules: []
    }),
    provider: "removed"
  });

  assert.match("error" in unlisted ? unlisted.error : "", /depends on the library "missing"/u);
  assert.deepEqual(failed, { error: "notes.json is not JSON" });
  assert.match("error" in removed ? removed.error : "", /"removed" is not part/u);
});

type Run = NonNullable<Parameters<typeof buildSystemFeature>[0][string]["run"]>;

const RUN_REQUEST = {
  runId: "build-1",
  provider: PROVIDER,
  projectPath: PROJECT_PATH,
  tasks: ["first", "second"],
  args: ["--all"],
  env: {}
};

async function started(run?: Run) {
  const { host, stop } = await startFakeHost([
    buildSystemFeature({
      [PROVIDER]: {
        resolve: () => ({
          name: "notes",
          modules: [{ name: "notes" }]
        }),
        run
      }
    })
  ]);
  const output: string[] = [];
  host.onMessage(BuildSystemMessageType.BUILD_TASK_OUTPUT, ({ data: { text, isError } }) => {
    output.push(isError ? `! ${text}` : text);
  });
  return {
    host,
    stop,
    output
  };
}

test("the tasks run in order and stream their output; a failure or no run says why", async () => {
  const { host, stop, output } = await started(({ task, args, write, writeError }) => {
    write(`${task} ${args.join()}`);

    if (task === "second") {
      writeError("broken");
      throw new Error("second failed");
    }
  });
  const answer = await host.sendMessage(BuildSystemMessageType.RUN_BUILD_TASKS, RUN_REQUEST);
  stop();
  const bare = await started();
  const unable = await bare.host.sendMessage(BuildSystemMessageType.RUN_BUILD_TASKS, RUN_REQUEST);
  bare.stop();

  assert.deepEqual(output, ["first --all", "second --all", "! broken"]);
  assert.deepEqual(answer, { error: "second failed" });
  assert.match(unable.error ?? "", /give defineBuildSystem a run function/u);
});

test("a cancel aborts the running task, and no later one starts", async () => {
  const tasks: string[] = [];
  const running = Promise.withResolvers<undefined>();
  const { host, stop } = await started(async ({ task, signal }) => {
    tasks.push(task);
    const aborted = Promise.withResolvers<undefined>();
    signal.addEventListener("abort", () => aborted.resolve(undefined));
    running.resolve(undefined);
    await aborted.promise;
  });
  const answer = host.sendMessage(BuildSystemMessageType.RUN_BUILD_TASKS, RUN_REQUEST);
  await running.promise;
  await host.sendMessage(BuildSystemMessageType.CANCEL_BUILD_TASKS, { runId: RUN_REQUEST.runId });

  assert.match((await answer).error ?? "", /abort/iu);
  assert.deepEqual(tasks, ["first"]);
  stop();
});

test("a task is a step of the Build tree, its steps hang under it, and parallel ones finish on their own", async () => {
  const { host, stop } = await started(async ({ step, write }) => {
    write("start\n");
    await step({
      title: "compile",
      async work(compile) {
        compile.progress({
          done: 1,
          total: 2
        });
        await Promise.all([
          compile.step({
            title: "a",
            work: () => undefined
          }),
          compile.step({
            title: "b",
            work: inner => inner.skip()
          })
        ]);
      }
    });
    await step({
      title: "lint",
      work() {
        throw new Error("lint failed");
      }
    });
  });
  const steps: string[] = [];
  host.onMessage(BuildSystemMessageType.BUILD_TASK_STEP, ({ data: { stepId, parentId, title, status, message } }) => {
    steps.push(`${stepId}<${parentId ?? "-"} ${title} ${status}${message === null ? "" : ` ${message}`}`);
  });
  const answer = await host.sendMessage(BuildSystemMessageType.RUN_BUILD_TASKS, {
    ...RUN_REQUEST,
    tasks: ["first"]
  });
  stop();

  assert.deepEqual(answer, { error: "lint failed" });
  assert.deepEqual(steps, [
    "1<- first running",
    "2<1 compile running",
    "2<1 compile running",
    "3<2 a running",
    "4<2 b running",
    "3<2 a success",
    "4<2 b skipped",
    "2<1 compile success",
    "5<1 lint running",
    "5<1 lint failure lint failed",
    "1<- first failure lint failed"
  ]);
});

test("a problem names its file in full, counts from zero and is an error unless it says otherwise", async () => {
  const { host, stop } = await started(({ problem }) => {
    problem({
      message: "Unknown name",
      path: "src/main.notes"
    });
  });
  const problems: Record<string, unknown>[] = [];
  host.onMessage(BuildSystemMessageType.BUILD_TASK_PROBLEM, ({ data: { path, line, severity } }) => {
    problems.push({
      path,
      line,
      severity
    });
  });
  await host.sendMessage(BuildSystemMessageType.RUN_BUILD_TASKS, RUN_REQUEST);
  assert.deepEqual(problems.slice(0, 1), [
    {
      path: resolve(RUN_REQUEST.projectPath, "src/main.notes"),
      line: 0,
      severity: "error"
    }
  ]);
  stop();
});
