<!-- The dialog of a new-file wizard: the template's step, with OK blocked while `validate` names a problem. -->
<script lang="ts">
  import type { Component } from "svelte";

  import Dialog from "#src/components/overlay/Dialog.svelte";

  import TemplateForm from "./TemplateForm.svelte";

  let {
    title,
    component,
    initial,
    validate,
    onok,
    oncancel
  }: {
    title: string;
    component: Component<{ values: Record<string, unknown> }>;
    initial: Record<string, unknown>;
    validate(values: Record<string, unknown>): string | null;
    onok(values: Record<string, unknown>): void;
    oncancel(): void;
  } = $props();

  let isOpen = $state(true);
  let current: Record<string, unknown> = {};
  let error = $state<string | null>(null);

  function changed(values: Record<string, unknown>) {
    current = values;
    error = validate(values);
  }
</script>

<Dialog {error} {oncancel} onok={() => onok(current)} {title} bind:isOpen>
  <TemplateForm {component} {initial} onchange={changed} />
</Dialog>
