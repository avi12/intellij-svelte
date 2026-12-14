import { defineProjectBadges } from "intellij-svelte/entrypoints";

export default defineProjectBadges({
  "*.test.*": "test",
  "*.generated.*": {
    text: "generated",
    color: "#8d6e63"
  }
});
