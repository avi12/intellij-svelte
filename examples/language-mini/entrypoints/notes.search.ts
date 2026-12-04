import { defineSearch } from "intellij-svelte/entrypoints";

import { readHeadings } from "./notes.symbols.ts";

export const search = defineSearch({
  title: "Notes",
  async run({ query }) {
    const wanted = query.toLowerCase();
    const headings = await readHeadings();
    const found = headings.filter(({ name }) => name.toLowerCase().includes(wanted));
    return found.map(({ name, path, start, note }) => ({
      label: name,
      detail: note,
      path,
      start
    }));
  }
});
