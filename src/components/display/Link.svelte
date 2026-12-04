<!--
@component
A clickable link.

@example
<Link onclick={() => openInBrowser("https://example.com")}>Docs</Link>
-->
<script lang="ts">
  import type { ClickableProps } from "#src/components/widget/props/base.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";

  const props: ClickableProps = $props();
</script>

<Widget tag={Tag.LINK} {...props} />
