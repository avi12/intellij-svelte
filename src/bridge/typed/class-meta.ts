import type { Topic } from "#src/bridge/types.js";

/** What the typed layer knows of a class: its name, and the JVM descriptors of each static it has. */
export interface ClassMeta {
  readonly className: string;
  readonly descriptors: Readonly<Record<string, readonly string[]>>;
  readonly topic?: Topic<unknown>;
}

/** The key a class object keeps its `ClassMeta` under, read by `bridge.batch` to record calls on it. */
export const CLASS_META = Symbol("intellij-svelte.class");

const DESCRIPTOR_PARAMETERS = /^\((?<parameters>[^)]*)\)/u;
const PARAMETER_TYPE = /\[*(?:L[^;]+;|[BCDFIJSZ])/gu;

/** How many parameters a JVM method descriptor declares. */
function arity(descriptor: string) {
  const parameters = DESCRIPTOR_PARAMETERS.exec(descriptor)?.groups?.["parameters"] ?? "";
  return parameters.match(PARAMETER_TYPE)?.length ?? 0;
}

/**
 * The descriptor a call of `argumentCount` arguments means, when exactly one overload takes that many; else nothing,
 * and the host chooses from what the arguments fit (and says so when it cannot).
 *
 * @param options - The descriptors of one static, and how many arguments the call has.
 * @returns The descriptor, or nothing when the arity does not decide.
 */
export function pickDescriptor({
  descriptors,
  argumentCount
}: {
  descriptors: readonly string[] | undefined;
  argumentCount: number;
}) {
  const fitting = (descriptors ?? []).filter(descriptor => arity(descriptor) === argumentCount);
  return fitting.length === 1 ? fitting[0] : undefined;
}
