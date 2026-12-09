<script lang="ts">
  import { chooseEntry, drawnItemsOf, type MenuEntry } from "#src/components/widget/menu/menu-entries.js";
  import { parsedHandler } from "#src/components/widget/payload.js";
  import type { InteractionProps } from "#src/components/widget/props/interaction.js";
  import { warnIfUnknownIcon } from "#src/icons/unknown-icon.js";
  import type { Tag } from "#src/protocol/names/tag.js";
  import {
    dragEndEventSchema,
    dropEventSchema,
    itemTargetSchema,
    menuClickEventSchema
  } from "#src/protocol/names/widget-events.js";
  import type { Snippet } from "svelte";

  type Handled = "contextMenu" | "ondrop" | "ondragend";

  interface Props extends Pick<InteractionProps, Handled> {
    tag: Tag;
    children?: Snippet | undefined;
    /** The element drawn, for a component that reaches it. */
    element?: unknown;
    [attribute: string]: unknown;
  }

  let {
    tag,
    children,
    element = $bindable(),
    contextMenu,
    ondrop,
    ondragend,
    ...attributes
  }: Props = $props();

  interface Opened {
    serial: number;
    entries: readonly MenuEntry[];
  }

  // What the host shows: a new `serial` is a request to open it
  let opened = $state.raw<Opened>({
    serial: 0,
    entries: []
  });

  const interactions = $derived({
    ...(contextMenu && {
      contextMenu: {
        serial: opened.serial,
        items: drawnItemsOf(opened.entries)
      },
      oncontextmenu: parsedHandler({
        schema: itemTargetSchema,
        handler(target) {
          opened = {
            serial: opened.serial + 1,
            entries: typeof contextMenu === "function" ? contextMenu(target) : contextMenu
          };
        }
      }),
      onmenuclick: parsedHandler({
        schema: menuClickEventSchema,
        handler: ({ id }) =>
          chooseEntry({
            entries: opened.entries,
            id
          })
      })
    }),
    ...(ondrop && {
      ondrop: parsedHandler({
        schema: dropEventSchema,
        handler: ondrop
      })
    }),
    ...(ondragend && {
      ondragend: parsedHandler({
        schema: dragEndEventSchema,
        handler: ondragend
      })
    })
  });

  $effect(() => {
    const { icon } = attributes;
    if (typeof icon === "string") {
      void warnIfUnknownIcon(icon);
    }
  });
</script>

<svelte:element this={tag} bind:this={element} {...interactions} {...attributes}>{@render children?.()}</svelte:element>
