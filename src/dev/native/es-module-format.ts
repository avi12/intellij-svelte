import { MODULE_FORMAT_ENV, ModuleFormat } from "#src/dev/native/module-format.js";

// Import this first in a test that feeds the runtime ES modules by hand, which the function format does not run: the
// test file's process then runs the ES module format whatever the default is. `real-server.test.ts` covers both.
process.env[MODULE_FORMAT_ENV] = ModuleFormat.ESM;
