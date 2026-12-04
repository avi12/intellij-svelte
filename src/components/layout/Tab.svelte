<!--
@component
One page of a Tabs.

@example
<Tabs><Tab title="Done" icon="AllIcons.Actions.Checked"><List {items} /></Tab></Tabs>
-->
<script lang="ts">
  import type { TabProps } from "#src/components/widget/props/layout.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";

  const props: TabProps = $props();
</script>

<Widget tag={Tag.TAB} {...props} />
