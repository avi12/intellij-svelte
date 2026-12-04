<script lang="ts" module>
  import { defineFileTemplate } from "intellij-svelte/entrypoints";

  export const fileTemplate = defineFileTemplate({
    title: "Todo List",
    description: "A Markdown todo list",
    values: {
      name: "todo",
      hasDoneSection: true
    },
    validate: ({ name }) => (/^[\w-]+$/u.test(name) ? null : "Name it with letters, digits, - or _"),
    generate: ({ values: { name, hasDoneSection } }) => ({
      [`${name}.md`]: [`# ${name}`, "", "- [ ] First", ...(hasDoneSection ? ["", "## Done"] : []), ""].join("\n")
    })
  });
</script>

<script lang="ts">
  import { CheckBox, Panel, TextField } from "intellij-svelte/components";
  import type { TemplateProps } from "intellij-svelte/entrypoints";

  let { values }: TemplateProps<typeof fileTemplate> = $props();
</script>

<Panel>
  <TextField placeholder="File name" bind:value={values.name} />
  <CheckBox bind:isSelected={values.hasDoneSection}>With a Done section</CheckBox>
</Panel>
