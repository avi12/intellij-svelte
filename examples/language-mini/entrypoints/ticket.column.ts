import { defineLogColumn } from "intellij-svelte/entrypoints";

/** The ticket a commit's message names, such as ABC-12. */
export const column = defineLogColumn({
  title: "Ticket",
  values: commits => commits.map(({ subject }) => /[A-Z]+-\d+/u.exec(subject)?.[0])
});
