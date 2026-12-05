<script lang="ts" module>
  import { defineToolWindow } from "intellij-svelte/entrypoints";
  import { ToolWindowAnchor } from "intellij-svelte/enums";

  export const toolWindow = defineToolWindow({
    title: "Canvas",
    anchor: ToolWindowAnchor.RIGHT
  });
</script>

<script lang="ts">
  import { Button, Canvas, CheckBox, Panel } from "intellij-svelte/components";
  import type { CanvasFrame } from "intellij-svelte/components";

  const WIDTH = 240;
  const HEIGHT = 120;
  const RADIUS = 10;
  const PERIOD_MS = 400;
  const HINT = {
    x: 8,
    y: 20
  };

  let isMoving = $state(false);
  let dots: {
    x: number;
    y: number;
  }[] = $state([]);

  function paint({ context, time }: CanvasFrame) {
    const sky = context.createLinearGradient(0, 0, 0, HEIGHT);
    sky.addColorStop(0, "#06182b");
    sky.addColorStop(1, "#00e5ff");
    context.fillStyle = sky;
    context.fillRect(0, 0, WIDTH, HEIGHT);

    context.fillStyle = "white";
    context.font = "14px sans-serif";
    context.fillText("Click to place a dot", HINT.x, HINT.y);

    const lift = isMoving ? Math.sin(time / PERIOD_MS) * RADIUS : 0;
    for (const { x, y } of dots) {
      context.beginPath();
      context.arc(x, y + lift, RADIUS, 0, Math.PI * 2);
      context.fill();
    }
  }
</script>

<Panel class="canvas">
  <Canvas
    draw={paint}
    height={HEIGHT}
    isAnimating={isMoving}
    label="Dots you placed"
    onpointerdown={({ offsetX, offsetY }) => dots.push({
      x: offsetX,
      y: offsetY
    })}
    width={WIDTH}
  />
  <CheckBox isSelected={isMoving} onchange={({ isSelected }) => (isMoving = isSelected)}>Animate</CheckBox>
  <Button onclick={() => (dots = [])}>Clear</Button>
</Panel>

<style>
  .canvas {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px;
  }
</style>
