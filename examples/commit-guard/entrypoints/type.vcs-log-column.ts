import { defineLogColumn } from "intellij-svelte/entrypoints";

import { typeOf } from "./shared/rules.ts";

// A "Type" column in Git > Log
export default defineLogColumn({
  title: "Type",
  values: commits => commits.map(({ subject }) => typeOf(subject))
});
