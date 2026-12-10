// Which examples a change can reach, for `bun run verify:examples --changed`.

/** What every example's zip is made of: the framework, the host it compiles, and what builds them. */
const FRAMEWORK =
  /^(?:src|host|native|tooling\/crates|scripts\/pack|scripts\/example)\/|^(?:package\.json|bun\.lock|Cargo\.(?:toml|lock)|tsconfig[^/]*\.json)$/u;
/** Among those, what never reaches a built plugin: tests, prose and the dev servers' crates. */
const NOT_SHIPPED =
  /\.test\.ts$|\.md$|\/(?:fixtures|tests|src\/test)\/|^tooling\/crates\/(?:host-hot|svelte-hot|web-hot|hot-core|intellij-dev|handover)\//u;
const EXAMPLE = /^examples\/([^/]+)\//u;

/**
 * The examples to build for these changed files: all of them for a change of the framework, else the changed ones.
 *
 * @example
 * affectedExamples({ files: ["examples/todo/entrypoints/a.ts"], examples: ["hello", "todo"] });
 *
 * @param options - Repository-relative paths with `/`, and every example's name.
 */
export function affectedExamples({ files, examples }: { files: string[]; examples: string[] }) {
  const isEveryOne = files.some(file => FRAMEWORK.test(file) && !NOT_SHIPPED.test(file));
  if (isEveryOne) {
    return examples;
  }

  const changed = new Set(files.map(file => EXAMPLE.exec(file)?.[1]));
  return examples.filter(name => changed.has(name));
}
