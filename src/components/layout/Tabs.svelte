<!--
@component
Tabs of which the selected one shows.

@example
<Tabs bind:selectedIndex><Tab title="Open"><Label>None</Label></Tab></Tabs>
-->
<script lang="ts">
  import { parsedHandler } from "#src/components/widget/payload.js";
  import type { TabsProps } from "#src/components/widget/props/layout.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";
  import { selectedIndexEventSchema } from "#src/protocol/names/widget-events.js";

  let { selectedIndex = $bindable(0), onchange, onclick, ...rest }: TabsProps = $props();
</script>

<Widget
  onchange={parsedHandler({
    schema: selectedIndexEventSchema,
    handler(event) {
      selectedIndex = event.selectedIndex;
      onchange?.(event);
    }
  })}
  onclick={parsedHandler({
    schema: selectedIndexEventSchema,
    handler: event => onclick?.(event)
  })}
  {selectedIndex}
  tag={Tag.TABS}
  {...rest}
/>
