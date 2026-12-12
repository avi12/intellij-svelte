// A library that declares the same global function as the framework adds an overload instead of clashing: this file
// failing `tsrs --noEmit` with "Duplicate identifier" is the regression.

import { test } from "node:test";

declare global {
  function showOpenFilePicker(options: { readonly legacy: true }): Promise<string[]>;
  function showDirectoryPicker(options: { readonly legacy: true }): Promise<string>;
  function getScreenDetails(options: { readonly legacy: true }): Promise<string>;
}

test("the framework's web globals merge with another declaration of the same function", () => undefined);
