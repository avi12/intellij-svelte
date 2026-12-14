<script lang="ts" module>
  import { defineTheme } from "intellij-svelte/entrypoints";

  export const entrypoint = defineTheme({ name: "Dusk CSS" });
</script>

<style lang="postcss">
  :root {
    --accent: light-dark(#3574f0, #548af7);
    --panel: light-dark(#f2f3f5, #1b1d27);

    background-image: url("images/hills.png");
    opacity: 0.15;
  }

  * {
    selectionBackground: var(--accent);
  }

  ToolWindow {
    background: var(--panel);
  }

  ProgressBar {
    progressColor: var(--accent);
  }

  Button {
    arc: 6;
  }

  ::editor {
    CARET_COLOR: var(--accent);
  }

  ::editor(DEFAULT_KEYWORD) {
    color: var(--accent);
    font-weight: bold;
  }
</style>
