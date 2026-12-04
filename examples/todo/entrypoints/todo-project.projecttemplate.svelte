<script lang="ts" module>
  import { defineProjectTemplate } from "intellij-svelte/entrypoints";

  export const projectTemplate = defineProjectTemplate({
    title: "Todo Project",
    description: "A folder that starts with a todo list",
    values: {
      owner: ""
    },
    validate: ({ owner }) => (owner.trim() ? null : "Say who the list belongs to"),
    generate: ({ values: { owner } }) => ({
      "TODO.md": `# Todos of ${owner}\n\n- [ ] First\n`
    })
  });
</script>

<script lang="ts">
  import { Panel, TextField } from "intellij-svelte/components";
  import type { TemplateProps } from "intellij-svelte/entrypoints";

  let { values }: TemplateProps<typeof projectTemplate> = $props();
</script>

<Panel>
  <TextField placeholder="Owner" bind:value={values.owner} />
</Panel>
