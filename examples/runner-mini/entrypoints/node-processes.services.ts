import { defineServices } from "intellij-svelte/entrypoints";

// A group in the Services tool window: this Node process, its memory as a badge, and its entry file to open
export const services = defineServices({
  title: "Node (mini)",
  items: () => [
    {
      id: String(process.pid),
      label: `Node ${process.version}`,
      badge: `${Math.round(process.memoryUsage().rss / 1_048_576)} MB`,
      tooltip: process.execPath,
      icon: "AllIcons.Nodes.Console",
      children: process.argv.slice(1).map((argument, i) => ({
        id: `argument-${i}`,
        label: argument
      }))
    }
  ],
  onOpen(item) {
    console.log(`opened ${item.label}`);
  }
});
