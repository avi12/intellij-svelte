import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import {
  adoptConfiguredModuleFormat,
  DEFAULT_MODULE_FORMAT,
  MODULE_FORMAT_ENV,
  ModuleFormat,
  moduleFormat
} from "./module-format.ts";

const previous = process.env[MODULE_FORMAT_ENV];
afterEach(() => {
  if (previous === undefined) {
    delete process.env[MODULE_FORMAT_ENV];
  } else {
    process.env[MODULE_FORMAT_ENV] = previous;
  }
});

test("nothing chosen means the default, which frees a replaced version", () => {
  delete process.env[MODULE_FORMAT_ENV];
  assert.equal(moduleFormat(), DEFAULT_MODULE_FORMAT);
  assert.equal(DEFAULT_MODULE_FORMAT, ModuleFormat.FUNCTION);
});

test("the config chooses when the environment does not", () => {
  delete process.env[MODULE_FORMAT_ENV];
  adoptConfiguredModuleFormat(ModuleFormat.ESM);
  assert.equal(moduleFormat(), ModuleFormat.ESM);
});

test("the environment wins over the config", () => {
  process.env[MODULE_FORMAT_ENV] = ModuleFormat.ESM;
  adoptConfiguredModuleFormat(ModuleFormat.FUNCTION);
  assert.equal(moduleFormat(), ModuleFormat.ESM);
});

test("a value that names no format is the default", () => {
  process.env[MODULE_FORMAT_ENV] = "native";
  assert.equal(moduleFormat(), DEFAULT_MODULE_FORMAT);
});
