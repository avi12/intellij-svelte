import { ModuleFormat, moduleFormat } from "#src/dev/native/module-format.js";

/** The `skip` option of a test that serves ES modules, which the function format does not run. */
export const SKIP_UNDER_FUNCTION_FORMAT =
  moduleFormat() === ModuleFormat.FUNCTION
    ? "this test serves ES modules, which the function format does not run"
    : false;
