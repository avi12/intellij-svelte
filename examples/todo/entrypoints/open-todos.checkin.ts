import { defineCheckinHandler } from "intellij-svelte/entrypoints";

export const checkin = defineCheckinHandler({
  beforeCheckin: ({ message }) => (message.includes("WIP") ? "The commit message still says WIP" : null)
});
