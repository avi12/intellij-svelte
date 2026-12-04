<!-- A wizard step: gives the template's component a reactive copy of its values and reports each change. -->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Component } from "svelte";

  let props: {
    component: Component<{ values: Record<string, unknown> }>;
    initial: Record<string, unknown>;
    onchange(values: Record<string, unknown>): void;
  } = $props();

  // A copy taken once: the step starts from the template's values and is the only one to change them after
  const values = $state(untrack(() => $state.snapshot(props.initial)));

  $effect(() => props.onchange($state.snapshot(values)));
</script>

<props.component {values} />
