import { defineLogColumn } from "intellij-svelte/entrypoints";

import { typeOf } from "./shared/rules.ts";

// A "Type" column in Git > Log
export const column = defineLogColumn({
  title: "Type",
  values: commits => commits.map(({ subject }) => typeOf(subject))
});
