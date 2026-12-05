<script lang="ts">
  import { Canvas } from "#src/components/index.js";

  import { drawing } from "./drawing.svelte.ts";
</script>

<Canvas
  draw={drawing.isEdited
    ? ({ context }) => context.strokeRect(0, 0, drawing.size, drawing.size)
    : ({ context }) => context.fillRect(0, 0, drawing.size, drawing.size)}
  isAnimating={drawing.isAnimating}
  label="Square"
/>
