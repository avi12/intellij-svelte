import { defineCheckinHandler } from "intellij-svelte/entrypoints";

export default defineCheckinHandler({
  beforeCheckin: ({ message }) => (message.includes("WIP") ? "The commit message still says WIP" : null)
});
