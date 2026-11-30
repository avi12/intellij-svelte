<script lang="ts">
  import { warnIfUnknownIcon } from "#src/icons/unknown-icon.js";
  import type { Tag } from "#src/protocol/names/tag.js";
  import type { Snippet } from "svelte";

  interface Props {
    tag: Tag;
    children?: Snippet | undefined;
    [attribute: string]: unknown;
  }

  const { tag, children, ...attributes }: Props = $props();

  $effect(() => {
    const { icon } = attributes;
    if (typeof icon === "string") {
      void warnIfUnknownIcon(icon);
    }
  });
</script>

<svelte:element this={tag} {...attributes}>{@render children?.()}</svelte:element>
