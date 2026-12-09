<!--
@component
The IDE's toolbar: buttons, toggles, radio choices, separators and drop-downs, or actions of the IDE.

@example
<Toolbar items={[{ title: "Refresh", icon: "AllIcons.Actions.Refresh", onclick: refresh }]} />
-->
<script lang="ts">
  import { chooseEntry, drawnItemsOf } from "#src/components/widget/menu/menu-entries.js";
  import { parsedHandler } from "#src/components/widget/payload.js";
  import type { ToolbarProps } from "#src/components/widget/props/layout.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";
  import { menuClickEventSchema } from "#src/protocol/names/widget-events.js";

  const { items, ...rest }: ToolbarProps = $props();
</script>

<Widget
  actions={drawnItemsOf(items)}
  onmenuclick={parsedHandler({
    schema: menuClickEventSchema,
    handler: ({ id }) =>
      chooseEntry({
        entries: items,
        id
      })
  })}
  tag={Tag.TOOLBAR}
  {...rest}
/>
