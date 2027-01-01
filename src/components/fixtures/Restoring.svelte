<script lang="ts">
  import { ScrollPane, TextArea } from "#src/components/index.js";
  import { restored } from "#src/components/fixtures/restored.js";

  const SAVED_TOP = 40;
  let pane = $state<ReturnType<typeof ScrollPane>>();
  let area = $state<ReturnType<typeof TextArea>>();

  $effect(() => {
    pane?.scrollTo({ top: SAVED_TOP });
    restored.push("pane");
  });

  $effect(() => {
    area?.setSelectionRange({
      selectionStart: 1,
      selectionEnd: 1
    });
    restored.push("area");
  });
</script>

<ScrollPane bind:this={pane}>x</ScrollPane>
<TextArea bind:this={area} value="text" />
