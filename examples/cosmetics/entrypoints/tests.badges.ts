import { defineProjectBadges } from "intellij-svelte/entrypoints";

export const badges = defineProjectBadges({
  "*.test.*": "test",
  "*.generated.*": {
    text: "generated",
    color: "#8d6e63"
  }
});
