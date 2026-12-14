import path from "node:path";

import { defineTests } from "intellij-svelte/entrypoints";

// Navigate > Test from `build.mjs` opens `build.test.mjs` beside it, Test Subject goes back, and Create New Test writes one
export const tests = defineTests({
  filePatterns: ["*.mjs"],
  findTests: file => [file.replace(/\.mjs$/u, ".test.mjs")],
  findSubject: file => [file.replace(/\.test\.mjs$/u, ".mjs")],
  createTest: ({ path: file }) => ({
    path: file.replace(/\.mjs$/u, ".test.mjs"),
    text: `import test from "node:test";\n\nimport "./${path.basename(file)}";\n\ntest("${path.basename(file, ".mjs")}", () => {});\n`
  })
});
