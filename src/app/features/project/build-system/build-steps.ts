import { BuildStepStatus } from "#src/protocol/areas/project/build-system.js";
import type {
  BuildProblem,
  BuildStep,
  BuildStepOptions,
  BuildStepProgress
} from "#src/protocol/areas/project/build-system.js";

/** One change of a step, as the host is told. */
export interface StepUpdate {
  readonly stepId: string;
  readonly parentId: string | null;
  readonly title: string;
  readonly status: BuildStepStatus;
  readonly message: string | null;
  readonly progress: BuildStepProgress | null;
}

/** Where steps and their output go. */
export interface StepSink {
  step(update: StepUpdate): void;
  output(output: { stepId: string; text: string; isError: boolean }): void;
  problem(problem: BuildProblem & { stepId: string }): void;
}

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Makes the `step` function of one run: each step reports that it started, how far it is and how it ended, as it
 * happens, so nothing waits for the run to finish.
 *
 * @example
 * const { runStep } = createStepRunner({ sink, signal });
 * await runStep({ title: "compile", parentId: null, work: () => {} });
 * @param options - The sink to report to, and the run's signal.
 * @returns The function that opens a step, given its parent.
 */
export function createStepRunner({ sink, signal }: { sink: StepSink; signal: AbortSignal }) {
  let count = 0;

  async function runStep<Result>({ title, work, parentId }: BuildStepOptions<Result> & { parentId: string | null }) {
    count += 1;
    const stepId = String(count);
    let outcome: BuildStepStatus = BuildStepStatus.SUCCESS;
    function report({ status, message = null, progress = null }: Partial<StepUpdate>) {
      sink.step({
        stepId,
        parentId,
        title,
        status: status ?? BuildStepStatus.RUNNING,
        message,
        progress
      });
    }

    const step: BuildStep = {
      title,
      signal,
      write: text =>
        sink.output({
          stepId,
          text,
          isError: false
        }),
      writeError: text =>
        sink.output({
          stepId,
          text,
          isError: true
        }),
      problem: problem =>
        sink.problem({
          ...problem,
          stepId
        }),
      progress: progress => report({ progress }),
      skip() {
        outcome = BuildStepStatus.SKIPPED;
      },
      step: options =>
        runStep({
          ...options,
          parentId: stepId
        })
    };
    report({});
    try {
      const result = await work(step);
      report({ status: outcome });
      return result;
    } catch (error) {
      report({
        status: BuildStepStatus.FAILURE,
        message: messageOf(error)
      });
      throw error;
    }
  }

  return { runStep };
}
