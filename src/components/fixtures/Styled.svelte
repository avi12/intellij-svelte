<script lang="ts">
  import { Button, Label, Panel, TextField } from "#src/components/index.js";

  import "./shared.css";

  let isWide = $state(false);
</script>

<Panel class={["form", { wide: isWide }]}>
  <Panel class="row">
    <TextField class="grow" />
    <Label class="shared">Note</Label>
    <Button isEnabled={false} onclick={() => (isWide = !isWide)}>Go</Button>
  </Panel>
</Panel>

<style>
  .form {
    --accent: #0000ff;

    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 12px;
    color: var(--accent);
  }

  .wide {
    padding: 20px;
  }

  .row {
    display: flex;
    gap: 8px;
  }

  .grow {
    flex: 1;
  }

  button:disabled {
    margin-left: 3px;
  }

  @media (width <= 600px) {
    .form {
      padding: 4px;
    }
  }

  @media (prefers-color-scheme: dark) {
    .form {
      background-color: #111111;
    }
  }
</style>
